package expo.modules.wifixnetwork

import expo.modules.wifixnetwork.PortalPages.Login
import expo.modules.wifixnetwork.PortalPages.Probe
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Pages as the campus FortiGate sent them to a phone on 24 December 2026, with the tokens changed. */
class PortalPagesTest {
  private val portal = "https://auth.iiitkottayam.ac.in:1442"
  private fun jump(address: String) =
    """<html><body><script language="JavaScript">window.location="$address";</script></body></html>"""
  private val form = """<form action="/" method="post"><input type="hidden" name="4Tredir" value="$portal/login?0330">""" +
    """<input type="hidden" name="magic" value="0374ab"><input type="hidden" name="" value=""><h1> Authentication Failed</h1>""" +
    """<input name="username" id="ft_un" type="text"><input name="password" id="ft_pd" type="password"></form>"""
  private val keepalivePage = """<a href="$portal/logout?0700aa"> logout </a><script>var countDownTime=10800 + 1;""" +
    """function countDown(){ if (countDownTime <= 0){ location.href="$portal/keepalive?0700bb"; return; } }</script>"""

  @Test fun `a refused password is not a sign-in, although the portal answers 200`() =
    assertEquals(Login.Rejected, PortalPages.login(200, null, form))

  @Test fun `the jump to the keepalive page is the sign-in`() =
    assertEquals(Login.Accepted("/keepalive?0700cc"), PortalPages.login(200, null, jump("$portal/keepalive?0700cc")))

  @Test fun `an unknown page is neither`() {
    assertEquals(Login.Unclear, PortalPages.login(200, null, "<html>Welcome</html>"))
    assertEquals(Login.Unclear, PortalPages.login(200, null, jump("https://evil.example/keepalive?0700cc")))
  }

  @Test fun `only a jump to the campus portal makes a network campus Wi-Fi`() {
    assertEquals(Probe.CAMPUS, PortalPages.probe(200, null, jump("$portal/fgtauth?037f")))
    assertEquals(Probe.OTHER_PORTAL, PortalPages.probe(302, "https://hotel.example/login", ""))
    assertEquals(Probe.OTHER_PORTAL, PortalPages.probe(200, null, jump("https://auth.iiitkottayam.ac.in.evil.example:1442/fgtauth")))
    assertEquals(Probe.ONLINE, PortalPages.probe(204, null, ""))
  }

  @Test fun `the keepalive page gives its countdown and next address`() {
    assertEquals(10_800L, PortalPages.countdown(keepalivePage))
    assertEquals("/keepalive?0700bb", PortalPages.keepalive(keepalivePage))
    assertNull(PortalPages.countdown(form))
  }

  @Test fun `an empty DNS reply is a no, and a reply to another question is ignored`() {
    val reply = DnsMessage.query("auth.iiitkottayam.ac.in", 7).also { it[2] = 0x81.toByte(); it[3] = 0x83.toByte() }
    assertEquals(emptyList<Any>(), DnsMessage.answers(reply, reply.size, 7))
    assertNull(DnsMessage.answers(reply, reply.size, 8))
    assertNull(DnsMessage.answers(reply, 20, 9))
  }
}
