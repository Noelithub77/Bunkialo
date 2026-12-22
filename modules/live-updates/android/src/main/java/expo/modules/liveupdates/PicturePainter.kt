package expo.modules.liveupdates

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.graphics.PathParser
import androidx.core.graphics.createBitmap
import androidx.core.graphics.drawable.IconCompat
import androidx.core.net.toUri
import org.json.JSONObject
import java.io.File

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

/** A few letters inside a ring that is filled as far as its share. */
internal fun paintRing(ring: LiveRing): Bitmap {
  val bitmap = createBitmap(PHOTO_WIDTH, PHOTO_WIDTH)
  val canvas = Canvas(bitmap)
  val half = PHOTO_WIDTH / 2f
  val stroke = PHOTO_WIDTH / 11f
  val color = Color.parseColor(ring.color)
  val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  // A dark plate keeps the letters readable on light and dark notification shades.
  paint.color = Color.BLACK
  canvas.drawCircle(half, half, half, paint)
  paint.style = Paint.Style.STROKE
  paint.strokeWidth = stroke
  paint.strokeCap = Paint.Cap.ROUND
  val edge = stroke / 2 + 4
  val oval = RectF(edge, edge, PHOTO_WIDTH - edge, PHOTO_WIDTH - edge)
  paint.color = ColorUtils.setAlphaComponent(color, 60)
  canvas.drawOval(oval, paint)
  paint.color = color
  if (ring.share > 0) canvas.drawArc(oval, -90f, 360f * ring.share.coerceAtMost(1f), false, paint)
  paint.style = Paint.Style.FILL
  paint.color = Color.WHITE
  paint.typeface = Typeface.DEFAULT_BOLD
  paint.textAlign = Paint.Align.CENTER
  paint.textSize = PHOTO_WIDTH * if (ring.text.length > 2) 0.27f else 0.42f
  canvas.drawText(ring.text, half, half - (paint.ascent() + paint.descent()) / 2, paint)
  return bitmap
}

/**
 * Reads an image bundled with the app: a file after an update over the air, or a drawable's name
 * in the build itself. In development it is a web address, which stays unread.
 */
private fun bundledPhoto(context: Context, source: String): Bitmap? {
  val uri = source.toUri()
  if (uri.scheme == "file") return BitmapFactory.decodeFile(uri.path)
  if (uri.scheme != null) return null
  @Suppress("DiscouragedApi") // JavaScript only knows the drawable's name.
  val id = context.resources.getIdentifier(source, "drawable", context.packageName)
  if (id == 0) return null
  return BitmapFactory.decodeResource(context.resources, id, BitmapFactory.Options().apply { inScaled = false })
}

/** Saves a bundled photo whole, or only the circle of its plate, for use while the app is closed. */
internal fun savePhoto(context: Context, source: String, target: String, plate: List<Float>?): Boolean {
  val photo = bundledPhoto(context, source) ?: return false
  val file = File(target.toUri().path ?: return false)
  val image = if (plate == null) photo else {
    val (x, y, radius) = plate
    createBitmap((radius * 2).toInt(), (radius * 2).toInt()).also { round ->
      val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
      paint.shader = BitmapShader(photo, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
        setLocalMatrix(Matrix().apply { setTranslate(radius - x, radius - y) })
      }
      Canvas(round).drawCircle(radius, radius, radius, paint)
    }
  }
  // Written beside the target first, so a half-written photo is never shown.
  val next = File(file.path + ".tmp")
  next.outputStream().use {
    image.compress(if (plate == null) Bitmap.CompressFormat.JPEG else Bitmap.CompressFormat.PNG, 90, it)
  }
  return next.renameTo(file)
}

/** Fills the right side with a photo that melts into black toward the words. */
private fun drawMeltingPhoto(canvas: Canvas, photo: Bitmap, width: Float, height: Float) {
  val left = width * 0.42f
  val scale = maxOf((width - left) / photo.width, height / photo.height)
  val shownWidth = (width - left) / scale
  val shownHeight = height / scale
  val cut = Rect(
    ((photo.width - shownWidth) / 2).toInt(), ((photo.height - shownHeight) / 2).toInt(),
    ((photo.width + shownWidth) / 2).toInt(), ((photo.height + shownHeight) / 2).toInt(),
  )
  canvas.drawBitmap(photo, cut, RectF(left, 0f, width, height), Paint(Paint.FILTER_BITMAP_FLAG))
  val fade = Paint().apply {
    shader = LinearGradient(left, 0f, left + (width - left) * 0.55f, 0f, Color.BLACK, Color.TRANSPARENT, Shader.TileMode.CLAMP)
  }
  canvas.drawRect(left - 1, 0f, width, height, fade)
}

/** Paints a LivePicture (a photo, SVG paths and labels) for a notification. */
internal fun paintPicture(picture: JSONObject): Bitmap {
  val width = picture.getDouble("width").toFloat()
  val scale = PICTURE_WIDTH / width
  val bitmap = createBitmap(PICTURE_WIDTH, (picture.getDouble("height") * scale).toInt())
  val canvas = Canvas(bitmap)
  canvas.drawColor(Color.BLACK)
  if (picture.has("photo")) {
    BitmapFactory.decodeFile(picture.getString("photo").toUri().path)
      ?.let { drawMeltingPhoto(canvas, it, bitmap.width.toFloat(), bitmap.height.toFloat()) }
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
