// Bundle the game, font and license into one offline HTML file.
const fs = require("node:fs");
const read = (path) => fs.readFileSync(path, "utf8");
const source = read("index.html")
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) => "<script>\n" + read(file) + "\n</script>",
  )
  .replace(
    /fonts\/files\/[\w-]+\.woff2/,
    (file) =>
      "data:font/woff2;base64," + fs.readFileSync(file).toString("base64"),
  );
fs.writeFileSync(
  "Sunset-Drift.html",
  source +
    "\n<!--\n" +
    read("fonts/LICENSE") +
    read("vendor/LICENSE") +
    "\n-->",
);
