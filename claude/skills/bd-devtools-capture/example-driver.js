module.exports = async ({ page, capture, showPanel, sleep }) => {
  await page.goto("https://example.com");
  await sleep(1500);
  await capture("network-example");
  await showPanel("console", "devtools-capture");
  await page.evaluate(() => console.log("devtools-capture console check"));
  await sleep(800);
  await capture("console-example");
};
