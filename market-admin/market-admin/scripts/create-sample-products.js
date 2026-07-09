const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

async function createSampleProducts() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Sản phẩm');

  // Header row
  worksheet.addRow([
    'Tên sản phẩm',
    'Đơn vị',
    'Mô tả',
    'Giá',
    'Số lượng',
    'Danh mục',
    'Link ảnh',
  ]);

  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF22C55E' }, // green
  };
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.alignment = { horizontal: 'center' };

  // Sample data rows — đơn vị tự do
  const products = [
    ['Rau muống', 'Kg', 'Rau muống sạch Đà Lạt, tưới tự nhiên', 22000, 45, 'vegetable', ''],
    ['Thịt ba chỉ', 'Kg', 'Thịt ba chỉ heo tươi ngon', 85000, 20, 'meat', ''],
    ['Nước ngọt Coca Cola', 'Lon', 'Nước ngọt Coca Cola 330ml', 12000, 80, 'beverage', ''],
    ['Gạo ST25 Bắc Sạch', 'Kg', 'Gạo ST25 Sóc Trăng hảo hạng 5kg', 55000, 25, 'grain', ''],
    ['Bánh KitKat', 'Thùng', 'Bánh KitKat hộp 24 gói', 180000, 10, 'snacks', ''],
  ];

  products.forEach((rowData) => {
    worksheet.addRow(rowData);
  });

  // Column widths
  worksheet.getColumn(1).width = 20; // Tên
  worksheet.getColumn(2).width = 12;  // Đơn vị
  worksheet.getColumn(3).width = 35;  // Mô tả
  worksheet.getColumn(4).width = 12;  // Giá
  worksheet.getColumn(5).width = 12;  // Số lượng
  worksheet.getColumn(6).width = 18;  // Danh mục
  worksheet.getColumn(7).width = 30;  // Link ảnh

  // Save
  const outputPath = path.join(__dirname, '..', 'public', 'mau-san-pham.xlsx');
  await workbook.xlsx.writeFile(outputPath);
  console.log('✅ Đã tạo file mẫu: public/mau-san-pham.xlsx');
  console.log('');
  console.log('📋 Hướng dẫn sử dụng:');
  console.log('   1. Mở file: market-admin/public/mau-san-pham.xlsx');
  console.log('   2. Tùy chỉnh dữ liệu hoặc thêm dòng mới');
  console.log('   3. Lưu file');
  console.log('   4. Vào trang Sản phẩm → Nhấn "Nhập Excel" → Chọn file');
  console.log('');
  console.log('📌 Cột "Danh mục" dùng key (không phải label):');
  console.log('   vegetable, meat, seafood, dry_food, spices, beverage,');
  console.log('   snacks, frozen, instant, dairy, grain, household,');
  console.log('   personal_care, cleaning, pet');
  console.log('');
  console.log('📌 Cột "Đơn vị" có thể nhập TỰ DO:');
}

createSampleProducts().catch(console.error);
