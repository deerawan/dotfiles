import argparse
import math

from PIL import Image, ImageDraw, ImageFont

RED = (220, 20, 20, 255)
LABEL_BACKGROUND = (255, 240, 241, 245)
LINE_WIDTH = 4
BOX_PADDING = 4
BOX_CORNER_RADIUS = 6
ARROW_HEAD_LENGTH = 22
ARROW_HEAD_HALF_WIDTH = 11
DEFAULT_ARROW_OFFSET = (-90, 80)
LABEL_FONT_SIZE = 26
LABEL_PADDING = (10, 6)
LABEL_CORNER_RADIUS = 8
LABEL_GAP_FROM_TAIL = 4
SUPERSAMPLE = 4
BOLD_FONTS_WITH_SYMBOLS = (
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
)


def load_label_font(size):
    for path in BOLD_FONTS_WITH_SYMBOLS:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def parse_numbers(text, count):
    numbers = [float(part) for part in text.split(",")]
    if len(numbers) != count:
        raise argparse.ArgumentTypeError(f"expected {count} comma-separated numbers, got {text!r}")
    return numbers


def parse_mark(text):
    geometry, _, label = text.partition("|")
    box_text, _, tail_text = geometry.partition(":")
    tail = parse_numbers(tail_text, 2) if tail_text else None
    return parse_numbers(box_text, 4), tail, label.strip() or None


def scaled(point):
    return (point[0] * SUPERSAMPLE, point[1] * SUPERSAMPLE)


def scaled_box(box):
    return [*scaled(box[:2]), *scaled(box[2:])]


def draw_arrow(draw, tail, head):
    length = math.dist(tail, head)
    if length == 0:
        return
    unit_x, unit_y = (head[0] - tail[0]) / length, (head[1] - tail[1]) / length
    head_base = (head[0] - unit_x * ARROW_HEAD_LENGTH, head[1] - unit_y * ARROW_HEAD_LENGTH)
    wing_offset = (-unit_y * ARROW_HEAD_HALF_WIDTH, unit_x * ARROW_HEAD_HALF_WIDTH)
    wings = [
        (head_base[0] + wing_offset[0], head_base[1] + wing_offset[1]),
        (head_base[0] - wing_offset[0], head_base[1] - wing_offset[1]),
    ]
    draw.line([scaled(tail), scaled(head_base)], fill=RED, width=LINE_WIDTH * SUPERSAMPLE)
    draw.polygon([scaled(head), *map(scaled, wings)], fill=RED)


def draw_label(draw, text, tail, head, image_size):
    font = load_label_font(LABEL_FONT_SIZE * SUPERSAMPLE)
    text_left, text_top, text_right, text_bottom = draw.textbbox((0, 0), text, font=font)
    width = (text_right - text_left) / SUPERSAMPLE + 2 * LABEL_PADDING[0]
    height = (text_bottom - text_top) / SUPERSAMPLE + 2 * LABEL_PADDING[1]

    length = math.dist(tail, head) or 1
    away_x, away_y = (tail[0] - head[0]) / length, (tail[1] - head[1]) / length
    center_x = tail[0] + away_x * (width / 2 + LABEL_GAP_FROM_TAIL)
    center_y = tail[1] + away_y * (height / 2 + LABEL_GAP_FROM_TAIL)
    left = min(max(center_x - width / 2, 0), image_size[0] - width)
    top = min(max(center_y - height / 2, 0), image_size[1] - height)

    draw.rounded_rectangle(
        scaled_box((left, top, left + width, top + height)),
        radius=LABEL_CORNER_RADIUS * SUPERSAMPLE,
        fill=LABEL_BACKGROUND,
    )
    text_origin = scaled((left + LABEL_PADDING[0], top + LABEL_PADDING[1]))
    draw.text((text_origin[0] - text_left, text_origin[1] - text_top), text, font=font, fill=RED)


def nearest_point_on_box(box, point):
    left, top, right, bottom = box
    return (min(max(point[0], left), right), min(max(point[1], top), bottom))


def clamp_to_image(point, size):
    return (min(max(point[0], 0), size[0] - 1), min(max(point[1], 0), size[1] - 1))


def annotate(source, destination, marks, scale):
    image = Image.open(source).convert("RGBA")
    overlay = Image.new("RGBA", (image.width * SUPERSAMPLE, image.height * SUPERSAMPLE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for box_spec, tail_spec, label in marks:
        left, top, right, bottom = (value * scale for value in box_spec)
        box = (left - BOX_PADDING, top - BOX_PADDING, right + BOX_PADDING, bottom + BOX_PADDING)
        draw.rounded_rectangle(
            scaled_box(box),
            radius=BOX_CORNER_RADIUS * SUPERSAMPLE,
            outline=RED,
            width=LINE_WIDTH * SUPERSAMPLE,
        )
        if tail_spec is None:
            tail = clamp_to_image((box[0] + DEFAULT_ARROW_OFFSET[0], box[3] + DEFAULT_ARROW_OFFSET[1]), image.size)
        else:
            tail = (tail_spec[0] * scale, tail_spec[1] * scale)
        head = nearest_point_on_box(box, tail)
        draw_arrow(draw, tail, head)
        if label:
            draw_label(draw, label, tail, head, image.size)
    smoothed_overlay = overlay.resize(image.size, Image.Resampling.LANCZOS)
    Image.alpha_composite(image, smoothed_overlay).convert("RGB").save(destination)


def main():
    parser = argparse.ArgumentParser(description="Draw a red box and arrow around each region of a screenshot.")
    parser.add_argument("source")
    parser.add_argument("destination")
    parser.add_argument(
        "--mark",
        action="append",
        required=True,
        type=parse_mark,
        metavar="LEFT,TOP,RIGHT,BOTTOM[:TAIL_X,TAIL_Y][|LABEL]",
        help="Region in CSS pixels, an optional arrow tail point, and an optional label drawn at the tail. "
        "Repeat per region.",
    )
    parser.add_argument("--scale", type=float, default=1.0, help="devicePixelRatio of the screenshot")
    arguments = parser.parse_args()
    annotate(arguments.source, arguments.destination, arguments.mark, arguments.scale)


if __name__ == "__main__":
    main()
