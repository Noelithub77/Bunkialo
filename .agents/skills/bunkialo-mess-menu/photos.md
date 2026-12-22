# Dish photos

The live lunch card draws `modules/live-updates/android/src/main/assets/meals/<name>.webp` behind the dish name. `PHOTOS` in `src/utils/live-updates/dishes.ts` maps dish names to files, first match first. Similar dishes share a photo, so check for a fitting one before adding another.

Lunch is the only meal that fits between two published classes, so breakfast and snacks need no photos.

## Add one

1. Find a photo with a licence that allows use in an app, such as Pexels or Unsplash. A Pinterest pin is a lead, not a source: follow it to a page with such a licence.
2. Pick a bowl or plate on a dark table that still reads at 150 px wide.
3. Crop around the dish, slightly right of centre, then fade its left side into black for the text. `CROP` is `WxH+X+Y` in the source, close to 19:12.

   ```sh
   magick source.jpg -crop "$CROP" +repage -resize 760x480^ -gravity center -extent 760x480 -modulate 94,105 \
     \( -size 480x760 gradient:white-black -rotate 90 -level 0%,55% \) -alpha off -compose CopyOpacity -composite fade.png
   magick -size 1080x480 xc:black fade.png -gravity east -compose over -composite -quality 78 -define webp:method=6 name.webp
   ```

4. Open the result. The dish must be recognisable and the left third black. Keep it under about 60 KB.
5. Add the name to `PHOTOS` and a row to the table below, then run `pnpm exec vitest run tests/unit/live-updates`. It checks that every weekday lunch has a photo and that the file exists.

A new file reaches phones only with a Play build. Until then the older build shows the names on plain black.

## Sources

All from Pexels, whose licence allows use in apps without credit.

| File | Source |
|---|---|
| `chicken-curry` | <https://www.pexels.com/photo/delicious-traditional-indian-chicken-curry-dish-35532821/> |
| `chicken-roast` | <https://www.pexels.com/photo/delicious-tandoori-chicken-with-green-chutney-30749027/> |
| `biryani` | <https://www.pexels.com/photo/delicious-indian-chicken-biryani-with-spicy-curry-28674660/> |
| `dal` | <https://www.pexels.com/photo/aromatic-indian-dal-in-a-copper-pot-28674710/> |
| `curry` | <https://www.pexels.com/photo/meal-in-pot-with-bowls-of-spices-and-salad-around-20408435/> |
