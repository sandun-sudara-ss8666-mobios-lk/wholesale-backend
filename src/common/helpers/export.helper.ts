import { Workbook } from 'exceljs';
import { Response } from 'express';

export class ExcelExportHelper {
  static async exportToExcel<T>(
    data: T[],
    headers: { header: string; key: keyof T; width?: number }[],
    filename: string,
    res: Response
  ) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Data');

    worksheet.columns = headers.map((h) => ({
      header: h.header,
      key: h.key as string,
      width: h.width || 20,
    }));

    worksheet.addRows(data);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}.xlsx`);

    await workbook.xlsx.write(res);
    res.end();
  }
}
