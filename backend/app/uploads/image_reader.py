import posixpath
import re
import zipfile
from dataclasses import dataclass
from io import BytesIO
from typing import BinaryIO
from xml.etree import ElementTree

from openpyxl import load_workbook

NAME_HEADER = "상품명"
DISPIMG = re.compile(r'DISPIMG\(\s*"([^"]+)"')
NS = {
    "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}


DATA_SHEET = "일별_원장데이터"


def excel_parts(raw: bytes) -> tuple[list[str], str]:
    try:
        with zipfile.ZipFile(BytesIO(raw)) as box:
            names = box.namelist()
            workbook = box.read("xl/workbook.xml").decode("utf-8", "ignore")
    except (zipfile.BadZipFile, KeyError):
        raise ValueError("엑셀(.xlsx) 파일이 아닙니다.")
    return names, workbook


def check_image_file(raw: bytes) -> None:
    names, workbook = excel_parts(raw)
    if f'name="{DATA_SHEET}"' in workbook:
        raise ValueError("데이터 파일입니다. 데이터 파일 칸에 올려 주세요.")
    if not any(name.startswith("xl/media/") for name in names):
        raise ValueError("사진이 없는 파일입니다. 상품 사진이 들어 있는 엑셀인지 확인해 주세요.")


@dataclass
class ImageRow:
    row_no: int
    product_name: str
    data: bytes


class ExcelImageReader:
    def read(self, file: BinaryIO) -> list[ImageRow]:
        raw = file.read()
        check_image_file(raw)
        book = load_workbook(BytesIO(raw))
        sheet = book.worksheets[0]
        header_row, name_col = self._find_header(sheet)
        names = {
            row: str(value).strip()
            for row in range(header_row + 1, sheet.max_row + 1)
            if (value := sheet.cell(row=row, column=name_col).value)
        }
        images = self._floating_images(sheet)
        images.update(self._cell_images(raw, sheet, header_row))
        return [
            ImageRow(row_no=row, product_name=names[row], data=data)
            for row, data in sorted(images.items())
            if row in names
        ]

    @staticmethod
    def _find_header(sheet) -> tuple[int, int]:
        for row in sheet.iter_rows(min_row=1, max_row=10):
            for cell in row:
                if str(cell.value or "").strip() == NAME_HEADER:
                    return cell.row, cell.column
        raise ValueError(f"'{NAME_HEADER}' 칸이 없습니다.")

    @staticmethod
    def _floating_images(sheet) -> dict[int, bytes]:
        found = {}
        for image in getattr(sheet, "_images", []):
            row = image.anchor._from.row + 1
            found[row] = image._data()
        return found

    @staticmethod
    def _cell_images(raw: bytes, sheet, header_row: int) -> dict[int, bytes]:
        with zipfile.ZipFile(BytesIO(raw)) as box:
            if "xl/cellimages.xml" not in box.namelist():
                return {}
            rels = ElementTree.fromstring(box.read("xl/_rels/cellimages.xml.rels"))
            targets = {
                r.get("Id"): posixpath.normpath(posixpath.join("xl", r.get("Target")))
                for r in rels.findall("rel:Relationship", NS)
            }
            media = {}
            root = ElementTree.fromstring(box.read("xl/cellimages.xml"))
            for pic in root.iter(f"{{{NS['xdr']}}}pic"):
                name = pic.find("xdr:nvPicPr/xdr:cNvPr", NS).get("name")
                blip = pic.find("xdr:blipFill/a:blip", NS)
                target = targets.get(blip.get(f"{{{NS['r']}}}embed"))
                if target in box.namelist():
                    media[name] = box.read(target)
        found = {}
        for row in sheet.iter_rows(min_row=header_row + 1):
            for cell in row:
                match = DISPIMG.search(str(cell.value or ""))
                if match and match.group(1) in media:
                    found[cell.row] = media[match.group(1)]
        return found
