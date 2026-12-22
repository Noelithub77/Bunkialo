package expo.modules.liveupdates

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Typeface
import androidx.core.graphics.PathParser
import androidx.core.graphics.createBitmap
import androidx.core.net.toUri
import org.json.JSONObject

private const val PICTURE_WIDTH = 1080
private const val ICON_WIDTH = 192

/** The small picture beside a card: a saved photo, or a drawing. */
internal fun cardIcon(card: LiveCard): Bitmap? {
  card.icon?.let { return paintPicture(it, ICON_WIDTH) }
  val path = card.photo?.toUri()?.path ?: return null
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeFile(path, bounds)
  val side = minOf(bounds.outWidth, bounds.outHeight)
  if (side <= 0) return null
  val photo = BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = maxOf(1, side / ICON_WIDTH) })
    ?: return null
  // Portraits are taller than they are wide, so the square is cut from the top, where the face is.
  val square = minOf(photo.width, photo.height)
  return Bitmap.createBitmap(photo, (photo.width - square) / 2, 0, square, square)
}

/** Paints a LivePicture (SVG paths and labels) for a notification. */
internal fun paintPicture(picture: JSONObject, pixels: Int = PICTURE_WIDTH): Bitmap {
  val width = picture.getDouble("width").toFloat()
  val scale = pixels / width
  val bitmap = createBitmap(pixels, (picture.getDouble("height") * scale).toInt())
  val canvas = Canvas(bitmap)
  canvas.drawColor(Color.BLACK)
  canvas.scale(scale, scale)
  val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }

  val shapes = picture.getJSONArray("shapes")
  for (index in 0 until shapes.length()) {
    val shape = shapes.getJSONObject(index)
    val path = PathParser.createPathFromPathData(shape.getString("d")) ?: continue
    if (shape.has("fill")) {
      paint.style = Paint.Style.FILL
      paint.color = Color.parseColor(shape.getString("fill"))
      canvas.drawPath(path, paint)
    }
    if (shape.has("stroke")) {
      paint.style = Paint.Style.STROKE
      paint.color = Color.parseColor(shape.getString("stroke"))
      paint.strokeWidth = shape.optDouble("width", 1.0).toFloat()
      val dash = shape.optDouble("dash", 0.0).toFloat()
      paint.pathEffect = if (dash > 0) DashPathEffect(floatArrayOf(0.1f, dash), 0f) else null
      canvas.drawPath(path, paint)
      paint.pathEffect = null
    }
  }

  val labels = picture.getJSONArray("labels")
  for (index in 0 until labels.length()) {
    val label = labels.getJSONObject(index)
    paint.typeface = Typeface.DEFAULT_BOLD
    paint.textSize = label.getDouble("size").toFloat()
    paint.textAlign = when (label.optString("align")) {
      "center" -> Paint.Align.CENTER
      "right" -> Paint.Align.RIGHT
      else -> Paint.Align.LEFT
    }
    val x = label.getDouble("x").toFloat()
    val y = label.getDouble("y").toFloat()
    if (!label.optBoolean("plain")) {
      paint.style = Paint.Style.STROKE
      paint.strokeWidth = 3.5f
      paint.color = Color.BLACK
      canvas.drawText(label.getString("text"), x, y, paint)
    }
    paint.style = Paint.Style.FILL
    paint.color = Color.parseColor(label.getString("color"))
    canvas.drawText(label.getString("text"), x, y, paint)
  }
  return bitmap
}
