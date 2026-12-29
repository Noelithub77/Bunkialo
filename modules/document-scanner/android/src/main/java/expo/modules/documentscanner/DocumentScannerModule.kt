package expo.modules.documentscanner

import android.app.Activity
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val REQUEST_SCAN = 5830

/** Opens Google's scanner. Play services draws it, so the app needs no camera permission. */
class DocumentScannerModule : Module() {
  private var waiting: Promise? = null

  private fun finish(answer: (Promise) -> Unit) {
    val promise = waiting ?: return
    waiting = null
    answer(promise)
  }

  override fun definition() = ModuleDefinition {
    Name("DocumentScanner")

    AsyncFunction("scan") { pageLimit: Int, promise: Promise ->
      if (waiting != null) throw CodedException("ERR_SCANNER_OPEN", "The scanner is already open", null)
      val activity = appContext.throwingActivity
      waiting = promise
      val options = GmsDocumentScannerOptions.Builder()
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
        .setGalleryImportAllowed(true)
        .setPageLimit(pageLimit)
        .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
        .build()
      fun fail(cause: Throwable) = finish { it.reject("ERR_SCANNER", cause.message, cause) }
      GmsDocumentScanning.getClient(options).getStartScanIntent(activity)
        .addOnSuccessListener { sender ->
          try {
            activity.startIntentSenderForResult(sender, REQUEST_SCAN, null, 0, 0, 0)
          } catch (error: Exception) {
            fail(error)
          }
        }
        .addOnFailureListener { fail(it) }
    }

    /** Page pictures as file addresses, or an empty list when the student closed the scanner. */
    OnActivityResult { _, result ->
      if (result.requestCode != REQUEST_SCAN) return@OnActivityResult
      val scan = if (result.resultCode == Activity.RESULT_OK) GmsDocumentScanningResult.fromActivityResultIntent(result.data) else null
      finish { promise -> promise.resolve(scan?.pages.orEmpty().map { it.imageUri.toString() }) }
    }

    OnDestroy { finish { it.resolve(emptyList<String>()) } }
  }
}
