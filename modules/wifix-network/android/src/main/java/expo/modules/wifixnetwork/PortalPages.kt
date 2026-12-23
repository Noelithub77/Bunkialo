package expo.modules.wifixnetwork

import java.net.URI
import java.net.URLEncoder

/**
 * Reads the campus FortiGate's pages. It answers a right and a wrong password alike with
 * HTTP 200, so only the page says what happened: a script redirect to its keepalive page after
 * a login, or the login form again after a wrong one.
 */
internal object PortalPages {
  const val HOST = "auth.iiitkottayam.ac.in"
  const val PORT = 1442
  const val LOGIN = "/login?0330598d1f22608a"
  const val LOGOUT = "/logout?0307020009020400"

  enum class Probe { ONLINE, CAMPUS, OTHER_PORTAL }

  sealed interface Login {
    data class Accepted(val keepalive: String?) : Login
    data object Rejected : Login
    data object Unclear : Login
  }

  /** What a `generate_204` request met. */
  fun probe(status: Int, location: String?, body: String): Probe = when {
    status == 204 -> Probe.ONLINE
    portalPath(location) != null || portalPath(redirect(body)) != null || isLoginForm(body) -> Probe.CAMPUS
    else -> Probe.OTHER_PORTAL
  }

  /** The hidden fields the form sends back, or null when the page has no login form. */
  fun loginFields(body: String): Map<String, String>? {
    val fields = Regex("""<input\b[^>]*>""", RegexOption.IGNORE_CASE).findAll(body).mapNotNull { tag ->
      val name = attribute(tag.value, "name") ?: return@mapNotNull null
      if (name == "magic" || name == "4Tredir") name to (attribute(tag.value, "value") ?: "") else null
    }.toMap()
    return fields.takeIf { !it["magic"].isNullOrEmpty() }
  }

  fun login(status: Int, location: String?, body: String): Login {
    val next = portalPath(location) ?: portalPath(redirect(body))
    return when {
      status !in 200..399 -> Login.Unclear
      isLoginForm(body) -> Login.Rejected
      next != null && next.startsWith("/keepalive?") -> Login.Accepted(next)
      countdown(body) != null -> Login.Accepted(null)
      else -> Login.Unclear
    }
  }

  /** Seconds until the keepalive page wants to be opened again. */
  fun countdown(body: String): Long? =
    Regex("""countDownTime\s*=\s*(\d+)""").find(body)?.groupValues?.get(1)?.toLongOrNull()?.takeIf { it in 10..86_400 }

  /** The keepalive page links to its own next address. */
  fun keepalive(body: String): String? =
    Regex("""["']([^"']*/keepalive\?[0-9A-Za-z]+)["']""").find(body)?.groupValues?.get(1)?.let(::portalPath)

  fun form(fields: Map<String, String>): String =
    fields.entries.joinToString("&") { (name, value) -> "${encode(name)}=${encode(value)}" }

  private fun isLoginForm(body: String) = loginFields(body) != null

  private fun redirect(body: String): String? =
    Regex("""(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']""").find(body)?.groupValues?.get(1)

  /** The path of an address on the campus portal, so nothing is ever sent to another host. */
  private fun portalPath(address: String?): String? {
    val uri = runCatching { URI("https://$HOST:$PORT/").resolve(address ?: return null) }.getOrNull() ?: return null
    if (uri.scheme != "https" || uri.host != HOST || uri.port != PORT || uri.userInfo != null) return null
    return uri.rawPath + (uri.rawQuery?.let { "?$it" } ?: "")
  }

  private fun attribute(tag: String, name: String): String? =
    Regex("""\b$name\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))""", RegexOption.IGNORE_CASE).find(tag)
      ?.groupValues?.drop(1)?.firstOrNull { it.isNotEmpty() }
      ?.replace("&quot;", "\"")?.replace("&#39;", "'")?.replace("&lt;", "<")?.replace("&gt;", ">")?.replace("&amp;", "&")

  private fun encode(text: String) = URLEncoder.encode(text, "UTF-8")
}
