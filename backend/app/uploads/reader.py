from io import BytesIO
from typing import BinaryIO

from openpyxl import load_workbook

from app.uploads.image_reader import excel_parts


class ExcelReader:
    SHEET = "일별_원장데이터"
    HEADER_ROW = 4
    COLUMNS = (
        "일자", "판매처", "상품코드", "상품명", "카테고리", "브랜드",
        "입고수량", "상품판매주문수량", "출고수량", "창고_기말재고",
    )

    def read(self, file: BinaryIO) -> list[dict]:
        raw = file.read()
        names, workbook = excel_parts(raw)
        if f'name="{self.SHEET}"' not in workbook:
            if any(name.startswith("xl/media/") for name in names):
                raise ValueError("사진 파일입니다. 이미지 파일 칸에 올려 주세요.")
            raise ValueError(f"'{self.SHEET}' 시트가 없습니다. 데이터 파일인지 확인해 주세요.")
        book = load_workbook(BytesIO(raw), read_only=True, data_only=True)
        rows = book[self.SHEET].iter_rows(
            min_row=self.HEADER_ROW, values_only=True
        )
        header = [str(v).strip() if v else "" for v in next(rows, ())]
        missing = [c for c in self.COLUMNS if c not in header]
        if missing:
            raise ValueError(f"칸이 없습니다: {', '.join(missing)}")
        index = {name: header.index(name) for name in self.COLUMNS}
        result = []
        for row_no, values in enumerate(rows, start=self.HEADER_ROW + 1):
            if not any(values) or str(values[index["일자"]]).strip() == "합계":
                continue
            row = {name: values[i] for name, i in index.items()}
            row["row_no"] = row_no
            result.append(row)
        return result
