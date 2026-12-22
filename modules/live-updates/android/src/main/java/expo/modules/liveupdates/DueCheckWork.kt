package expo.modules.liveupdates

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import expo.modules.backgroundtask.BackgroundTaskConsumer
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

private const val TIME_LIMIT = 60_000L

/**
 * Runs the app's background sync now, so submitted work leaves the plan before its countdown.
 * It calls the tasks directly because expo-background-task would queue another run each time.
 */
class DueCheckWork(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val service = TaskServiceProviderHelper.getTaskServiceImpl(applicationContext) ?: return Result.success()
    val runs = service.getTaskConsumers(applicationContext.packageName)
      .filterIsInstance<BackgroundTaskConsumer>()
      .map { consumer -> CompletableDeferred<Unit>().also { done -> consumer.executeTask { done.complete(Unit) } } }
    withTimeoutOrNull(TIME_LIMIT) { runs.forEach { it.await() } }
    return Result.success()
  }
}
