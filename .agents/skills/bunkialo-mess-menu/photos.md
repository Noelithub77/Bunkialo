# Dish photos

`src/assets/meals/<name>.webp` holds every dish photo, 720 by 450. The dashboard and Mess tab show a frosted copy that fills the card, from `src/assets/meals/frosted`. The widget shows the food as a round plate. The live lunch card and favourite dish reminders use the whole photo and draw their own fade.

- `PHOTOS` in `src/utils/dishes.ts` maps dish names to files, first match first. Similar dishes share a photo, so check for a fitting one before adding another.
- `MEAL_PHOTOS` in `src/data/meal-photos.ts` gives each file its plate circle `[x, y, radius]` in photo pixels. The glow behind it is the meal's colour, `MEAL_COLORS` in `src/data/mess.ts`.

## Add one

1. Find a photo with a licence that allows use in an app, such as Pexels or Unsplash. A Pinterest pin is a lead, not a source: follow it to a page with such a licence.
2. Pick a bowl or plate seen from above or close to it, with the food filling the dish. It must read at 100 px wide.
3. Crop to 16:10 around the dish. `CROP` is `WxH+X+Y` in the source.

   ```sh
   magick source.jpg -crop "$CROP" +repage -resize 720x450^ -gravity center -extent 720x450 -strip -quality 80 -define webp:method=6 name.webp
   ```

4. Choose the largest circle that holds only the dish, then look at it. The food must be recognisable, with no table corners inside.

   ```sh
   magick name.webp \( -size 720x450 xc:black -fill white -draw "circle $X,$Y $X,$((Y - R))" \) -alpha off -compose CopyOpacity -composite plate.png
   ```

5. Add the name to `PHOTOS`, its circle to `MEAL_PHOTOS`, and a row to the table below.
6. Run `pnpm exec tsx scripts/frost-dish-photos.ts` to make the frosted copy, and add it to `src/data/frosted-photos.ts`. The circle decides where the dish sits.
7. Run `pnpm exec vitest run tests/unit/utils/dishes.test.ts`. It checks that every lead dish has a photo and that the file exists.

When you replace a photo or move its circle, make its frosted copy again and raise `PHOTO_SET`, or phones keep the copy they saved. New photos reach phones over the air.

## Sources

All from Pexels, whose licence allows use in apps without credit.

| File | Source |
|---|---|
| `aloo-roast` | <https://www.pexels.com/photo/6642508/> |
| `biryani` | <https://www.pexels.com/photo/delicious-indian-chicken-biryani-with-spicy-curry-28674660/> |
| `bonda` | <https://www.pexels.com/photo/30174012/> |
| `bun` | <https://www.pexels.com/photo/38019475/> |
| `butter-chicken` | <https://www.pexels.com/photo/9609844/> |
| `chaat` | <https://www.pexels.com/photo/street-food-delight-captured-in-puri-india-35113190/> |
| `chicken-curry` | <https://www.pexels.com/photo/10445627/> |
| `chicken-roast` | <https://www.pexels.com/photo/delicious-tandoori-chicken-with-green-chutney-30749027/> |
| `chilli-chicken` | <https://www.pexels.com/photo/28445830/> |
| `chole` | <https://www.pexels.com/photo/7364662/> |
| `curry`, `dal` | <https://www.pexels.com/photo/10508207/> |
| `dosa` | <https://www.pexels.com/photo/35351659/> |
| `fried-rice` | <https://www.pexels.com/photo/5409019/> |
| `idli` | <https://www.pexels.com/photo/14831540/> |
| `kanji` | <https://www.pexels.com/photo/12199532/> |
| `kurma` | <https://www.pexels.com/photo/36460902/> |
| `naan` | <https://www.pexels.com/photo/20446390/> |
| `pav-bhaji` | <https://www.pexels.com/photo/7625089/> |
| `pazhampuri` | <https://www.pexels.com/photo/banana-fritters-on-ceramic-bowl-5410407/> |
| `poha` | <https://www.pexels.com/photo/30769669/> |
| `puri` | <https://www.pexels.com/photo/8617361/> |
| `sadya` | <https://www.pexels.com/photo/5410418/> |
| `samosa` | <https://www.pexels.com/photo/36170557/> |
| `sweetcorn` | <https://www.pexels.com/photo/corn-kernels-on-strainer-1359315/> |
| `vada-pav` | <https://www.pexels.com/photo/delicious-indian-snack-vada-pav-with-spicy-chili-34682732/> |
