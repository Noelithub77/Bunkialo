package expo.modules.liveupdates

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.PathParser
import androidx.core.graphics.createBitmap
import androidx.core.graphics.drawable.IconCompat
import androidx.core.net.toUri
import org.json.JSONObject
import java.io.IOException

private const val PICTURE_WIDTH = 1080
private const val PHOTO_WIDTH = 192
private const val BADGE_WIDTH = 96

/** The saved photo beside a card. */
internal fun cardPhoto(card: LiveCard): Bitmap? {
  val path = card.photo?.toUri()?.path ?: return null
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeFile(path, bounds)
  val side = minOf(bounds.outWidth, bounds.outHeight)
  if (side <= 0) return null
  val photo = BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = maxOf(1, side / PHOTO_WIDTH) })
    ?: return null
  // Portraits are taller than they are wide, so the square is cut from the top, where the face is.
  val square = minOf(photo.width, photo.height)
  return Bitmap.createBitmap(photo, (photo.width - square) / 2, 0, square, square)
}

/** The right end of a wide picture, where a photo sits, for the closed card. */
internal fun thumbnail(picture: Bitmap): Bitmap {
  val side = minOf(picture.width, picture.height)
  return Bitmap.createBitmap(picture, picture.width - side, 0, side, side)
}

/** A small round marker that rides on the progress line. */
internal fun badge(context: Context, glyph: Int, color: Int): IconCompat {
  val bitmap = createBitmap(BADGE_WIDTH, BADGE_WIDTH)
  val canvas = Canvas(bitmap)
  val half = BADGE_WIDTH / 2f
  canvas.drawCircle(half, half, half, Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color })
  val inset = BADGE_WIDTH / 5
  ContextCompat.getDrawable(context, glyph)?.mutate()?.apply {
    // Course colours are light, so their glyph is dark. The resting marker is dark, so its glyph is light.
    setTint(if (ColorUtils.calculateLuminance(color) > 0.2) Color.BLACK else Color.WHITE)
    setBounds(inset, inset, BADGE_WIDTH - inset, BADGE_WIDTH - inset)
    draw(canvas)
  }
  return IconCompat.createWithBitmap(bitmap)
}

private fun shippedPhoto(context: Context, name: String): Bitmap? = try {
  context.assets.open("meals/$name.webp").use(BitmapFactory::decodeStream)
} catch (_: IOException) {
  null
}

/** Paints a LivePicture (a photo, SVG paths and labels) for a notification. */
internal fun paintPicture(context: Context, picture: JSONObject): Bitmap {
  val width = picture.getDouble("width").toFloat()
  val scale = PICTURE_WIDTH / width
  val bitmap = createBitmap(PICTURE_WIDTH, (picture.getDouble("height") * scale).toInt())
  val canvas = Canvas(bitmap)
  canvas.drawColor(Color.BLACK)
  if (picture.has("photo")) {
    shippedPhoto(context, picture.getString("photo"))?.let {
      canvas.drawBitmap(it, null, Rect(0, 0, bitmap.width, bitmap.height), Paint(Paint.FILTER_BITMAP_FLAG))
    }
  }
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
