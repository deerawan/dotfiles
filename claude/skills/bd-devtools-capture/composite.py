import sys
from PIL import Image
devtools_path, page_path, out_path = sys.argv[1:4]
devtools = Image.open(devtools_path).convert("RGB")
page = Image.open(page_path).convert("RGB")
if page.width != devtools.width:
    page = page.resize((devtools.width, round(page.height * devtools.width / page.width)))
devtools.paste(page.crop((0, 0, page.width, min(page.height, devtools.height))), (0, 0))
devtools.save(out_path)
