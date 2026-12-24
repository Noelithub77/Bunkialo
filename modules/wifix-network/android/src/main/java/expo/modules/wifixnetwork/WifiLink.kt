package expo.modules.wifixnetwork

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL
import android.net.NetworkCapabilities.NET_CAPABILITY_NOT_VPN
import android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED
import android.net.NetworkCapabilities.TRANSPORT_CELLULAR
import android.net.NetworkCapabilities.TRANSPORT_VPN
import android.net.NetworkCapabilities.TRANSPORT_WIFI
import android.system.ErrnoException
import android.system.OsConstants
import java.io.ByteArrayOutputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import javax.net.ssl.SSLParameters
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

internal class Reply(val status: Int, val location: String?, val body: String)

/** How a request can get to the phone's Wi-Fi. */
internal enum class Route {
  DIRECT,
  /**
   * A VPN on this Wi-Fi keeps apps off it, also for addresses it does not carry. An ordinary
   * request follows the VPN's own routes, and many leave the campus network alone.
   */
  VPN,
  /** The VPN runs over mobile data, or Android does not let apps on this Wi-Fi yet. */
  SHUT,
}

/**
 * The phone's Wi-Fi, with requests that stay on it while mobile data is the default network.
 *
 * It uses plain sockets on purpose. Android blocks `http://` in release builds, and only a plain
 * request shows a captive portal. The campus DNS server is asked directly because the portal's
 * name exists only there, so a private DNS setting on the phone cannot find it.
 */
internal class WifiLink private constructor(private val manager: ConnectivityManager, val network: Network) {
  /** Identifies this connection until Wi-Fi reconnects. */
  val id: Long get() = network.networkHandle

  val capabilities: NetworkCapabilities? get() = manager.getNetworkCapabilities(network)
  val validated get() = capabilities?.hasCapability(NET_CAPABILITY_VALIDATED) == true
  val captive get() = capabilities?.hasCapability(NET_CAPABILITY_CAPTIVE_PORTAL) == true

  /** The VPN this app goes through, if any. One that leaves the app out does not count. */
  private val vpn get() = manager.activeNetwork?.let(manager::getNetworkCapabilities)?.takeIf { it.hasTransport(TRANSPORT_VPN) }
  val behindVpn get() = vpn != null

  /** Asked for every request, because a VPN can come and go at any time. It sends nothing. */
  val route: Route get() {
    try {
      DatagramSocket().use(network::bindSocket)
      return Route.DIRECT
    } catch (_: IOException) {
      val here = vpn?.let { it.hasTransport(TRANSPORT_WIFI) && !it.hasTransport(TRANSPORT_CELLULAR) }
      return if (here == true) Route.VPN else Route.SHUT
    }
  }

  private fun attach(bind: () -> Unit) = when (route) {
    Route.DIRECT -> bind()
    Route.VPN -> Unit
    Route.SHUT -> throw ShutException()
  }

  /** Android keeps an old answer for minutes. A report that disagrees makes it check again now. */
  fun report(online: Boolean) = manager.reportNetworkConnectivity(network, online)

  fun request(
    host: String,
    address: InetAddress,
    port: Int,
    path: String,
    secure: Boolean,
    form: String? = null,
    timeoutMs: Int = 8000,
  ): Reply {
    val deadline = System.nanoTime() + timeoutMs * 1_000_000L
    Socket().use { plain ->
      attach { network.bindSocket(plain) }
      plain.connect(InetSocketAddress(address, port), minOf(timeoutMs, 5000))
      plain.soTimeout = remaining(deadline)
      val socket = if (secure) secure(plain, host, port) else plain
      val body = form?.toByteArray()
      val head = buildString {
        append(if (form == null) "GET" else "POST").append(" $path HTTP/1.0\r\n")
        append("Host: ").append(if (port == 80) host else "$host:$port").append("\r\n")
        append("User-Agent: Mozilla/5.0 (Linux; Android) Bunkialo\r\nAccept: */*\r\nConnection: close\r\n")
        if (body != null) append("Content-Type: application/x-www-form-urlencoded\r\nContent-Length: ${body.size}\r\n")
        append("\r\n")
      }
      socket.getOutputStream().apply {
        write(head.toByteArray() + (body ?: ByteArray(0)))
        flush()
      }
      return read(socket, plain, deadline)
    }
  }

  /** Whether something answers there at all, for a VPN that may lead elsewhere. */
  fun reaches(address: InetAddress, port: Int, timeoutMs: Int): Boolean = try {
    Socket().use { socket ->
      attach { network.bindSocket(socket) }
      socket.connect(InetSocketAddress(address, port), timeoutMs)
      true
    }
  } catch (_: IOException) {
    false
  }

  /** Only the certificate proves this is the campus portal, because the network picks the address. */
  private fun secure(plain: Socket, host: String, port: Int): Socket {
    val socket = (SSLSocketFactory.getDefault() as SSLSocketFactory).createSocket(plain, host, port, true) as SSLSocket
    socket.sslParameters = SSLParameters().apply {
      endpointIdentificationAlgorithm = "HTTPS"
      serverNames = listOf(javax.net.ssl.SNIHostName(host))
      protocols = socket.enabledProtocols
      cipherSuites = socket.enabledCipherSuites
    }
    socket.startHandshake()
    return socket
  }

  private fun read(socket: Socket, plain: Socket, deadline: Long): Reply {
    val input = socket.getInputStream()
    val bytes = ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    var headEnd = -1
    var end = Int.MAX_VALUE
    var headers = emptyList<String>()
    while (bytes.size() < end) {
      plain.soTimeout = remaining(deadline)
      val count = input.read(buffer)
      if (count < 0) break
      bytes.write(buffer, 0, count)
      if (bytes.size() > MAX_BYTES) throw IOException("The reply was too long")
      if (headEnd < 0) {
        headEnd = bytes.toString("ISO-8859-1").indexOf("\r\n\r\n")
        if (headEnd < 0) continue
        headers = bytes.toString("ISO-8859-1").substring(0, headEnd).split("\r\n")
        val length = if (status(headers) == 204) 0 else header(headers, "Content-Length")?.toIntOrNull()
        if (length != null) end = headEnd + 4 + length
      }
    }
    if (headEnd < 0) throw IOException("The connection closed without a reply")
    val body = bytes.toByteArray().let { String(it, headEnd + 4, it.size - headEnd - 4) }
    return Reply(status(headers), header(headers, "Location"), body)
  }

  private fun status(headers: List<String>) =
    headers.first().split(' ').getOrNull(1)?.toIntOrNull() ?: throw IOException("Not an HTTP reply")

  private fun header(headers: List<String>, name: String) =
    headers.firstOrNull { it.startsWith("$name:", ignoreCase = true) }?.substringAfter(':')?.trim()

  private fun remaining(deadline: Long): Int {
    val left = (deadline - System.nanoTime()) / 1_000_000
    if (left <= 0) throw SocketTimeoutException("No answer in time")
    return left.toInt()
  }

  /**
   * Asks every DNS server of this Wi-Fi at once and takes the first address. Public servers do not
   * know the portal, so their "no such name" never ends the search early. Empty means every server
   * said no; no answer at all is an error.
   */
  fun resolve(host: String, waitsMs: List<Int> = listOf(250, 500, 1000, 1500)): List<InetAddress> {
    val servers = manager.getLinkProperties(network)?.dnsServers.orEmpty()
    if (servers.isEmpty()) throw IOException("This Wi-Fi has no DNS server")
    val id = (System.nanoTime().toInt() and 0xffff)
    val query = DnsMessage.query(host, id)
    val denied = mutableSetOf<InetAddress>()
    DatagramSocket().use { socket ->
      attach { network.bindSocket(socket) }
      // One lost packet is common on busy Wi-Fi, so the question goes out again soon.
      for (waitMs in waitsMs) {
        servers.filter { it !in denied }.forEach { server ->
          try {
            socket.send(DatagramPacket(query, query.size, server, 53))
          } catch (error: IOException) {
            if (refused(error)) throw ShutException()
          }
        }
        val deadline = System.nanoTime() + waitMs * 1_000_000L
        while (denied.size < servers.size) {
          val left = (deadline - System.nanoTime()) / 1_000_000
          if (left <= 0) break
          socket.soTimeout = left.toInt()
          val packet = DatagramPacket(ByteArray(2048), 2048)
          try {
            socket.receive(packet)
          } catch (_: SocketTimeoutException) {
            break
          }
          if (packet.address !in servers) continue
          val addresses = DnsMessage.answers(packet.data, packet.length, id) ?: continue
          if (addresses.isNotEmpty()) return addresses
          denied += packet.address
        }
        if (denied.size == servers.size) return emptyList()
      }
    }
    if (denied.isNotEmpty()) return emptyList()
    throw IOException("The Wi-Fi's DNS server did not answer")
  }

  companion object {
    private const val MAX_BYTES = 262_144

    /** Android itself said no, as it does when the phone allows no connection without its VPN. */
    fun refused(error: Throwable?): Boolean = generateSequence(error) { it.cause }.any {
      it is ShutException || it is ErrnoException && (it.errno == OsConstants.EPERM || it.errno == OsConstants.EACCES)
    }

    /** All Wi-Fi networks are searched, since a captive one is never the default network. */
    @Suppress("DEPRECATION")
    fun find(context: Context): WifiLink? {
      val manager = context.getSystemService(ConnectivityManager::class.java) ?: return null
      return manager.allNetworks.filter { network ->
        val capabilities = manager.getNetworkCapabilities(network) ?: return@filter false
        capabilities.hasTransport(TRANSPORT_WIFI) && capabilities.hasCapability(NET_CAPABILITY_NOT_VPN) &&
          capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
      }.map { WifiLink(manager, it) }.let { links -> links.firstOrNull { it.captive } ?: links.firstOrNull() }
    }
  }
}

internal class ShutException : IOException("Android keeps apps off this Wi-Fi")

/** Just enough DNS to ask for an IPv4 address. */
internal object DnsMessage {
  fun query(host: String, id: Int): ByteArray {
    val bytes = ByteArrayOutputStream()
    DataOutputStream(bytes).apply {
      for (value in listOf(id, 0x0100, 1, 0, 0, 0)) writeShort(value)
      host.split('.').forEach { label ->
        writeByte(label.length)
        writeBytes(label)
      }
      writeByte(0)
      writeShort(1)
      writeShort(1)
    }
    return bytes.toByteArray()
  }

  /** The addresses in a reply, empty when the server knows none, or null when it answers something else. */
  fun answers(bytes: ByteArray, length: Int, id: Int): List<InetAddress>? = try {
    if (length < 12 || short(bytes, 0) != id || short(bytes, 2) and 0x8000 == 0) {
      null
    } else {
      var at = 12
      repeat(short(bytes, 4)) { at = skipName(bytes, at) + 4 }
      buildList {
        repeat(short(bytes, 6)) {
          at = skipName(bytes, at)
          val size = short(bytes, at + 8)
          if (at + 10 + size > length) return null
          if (short(bytes, at) == 1 && size == 4) add(InetAddress.getByAddress(bytes.copyOfRange(at + 10, at + 14)))
          at += 10 + size
        }
      }
    }
  } catch (_: IndexOutOfBoundsException) {
    null
  }

  private fun short(bytes: ByteArray, at: Int) = ((bytes[at].toInt() and 0xff) shl 8) or (bytes[at + 1].toInt() and 0xff)

  private fun skipName(bytes: ByteArray, start: Int): Int {
    var at = start
    while (true) {
      val size = bytes[at].toInt() and 0xff
      if (size == 0) return at + 1
      if (size and 0xc0 == 0xc0) return at + 2
      at += size + 1
    }
  }
}
