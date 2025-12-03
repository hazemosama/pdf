import { createClient } from "@supabase/supabase-js";
import QRCode from "qrcode";
import puppeteer from "puppeteer";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

// Setup for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

// Configuration with validation
const config = {
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_KEY,
  outputDir: process.env.OUTPUT_DIR || "./output",
  tableName: process.env.TABLE_NAME || "items",
};

// Validate required environment variables
if (!config.supabaseUrl || !config.supabaseKey) {
  console.error(
    "❌ Error: SUPABASE_URL and SUPABASE_KEY must be set in .env file"
  );
  process.exit(1);
}

const supabase = createClient(config.supabaseUrl, config.supabaseKey);

async function generatePDFsByColor() {
  try {
    console.log("📊 Fetching data from Supabase...");
    console.log(`   Table: ${config.tableName}`);

    // 1) نجيب كل البيانات - pagination للـ 30k rows
    let allData = [];
    let from = 0;
    const batchSize = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error, count } = await supabase
        .from(config.tableName)
        .select("*", { count: "exact" })
        .range(from, from + batchSize - 1);

      if (error) {
        throw new Error(`Supabase error: ${error.message}`);
      }

      if (data && data.length > 0) {
        allData = allData.concat(data);
        from += batchSize;
        console.log(
          `   Fetched ${allData.length}${count ? ` / ${count}` : ""} items...`
        );

        // لو البيانات اللي جت أقل من batch size، يبقى خلصنا
        if (data.length < batchSize) {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    }

    const data = allData;

    if (!data || data.length === 0) {
      console.warn("⚠️  No data found in the table");
      return;
    }

    console.log(`✅ Total fetched: ${data.length} items`);

    // 2) نجيب كل الألوان unique من color_name
    const colors = [
      ...new Set(data.map((item) => item.color_name).filter(Boolean)),
    ];

    if (colors.length === 0) {
      console.warn("⚠️  No colors found in data");
      return;
    }

    console.log(
      `🎨 Found ${colors.length} unique colors: ${colors.join(", ")}`
    );

    // Ensure output directory exists
    await fs.mkdir(config.outputDir, { recursive: true });

    // Process each color
    for (const color of colors) {
      console.log(`\n🔄 Processing color: ${color}`);

      // 3) نفلتر كل rows الخاصة باللون
      const rowsByColor = data.filter((item) => item.color_name === color);

      console.log(`   📄 ${rowsByColor.length} items found`);

      if (rowsByColor.length === 0) continue;

      // 4) نجهز HTML للـ PDF (QR code بس بدون تفاصيل)
      console.log(`   ⏳ Generating QR codes...`);
      const html = await generateHTML(rowsByColor, color);

      // 6) نعمل PDF مخصوص للون
      const filename = path.join(
        config.outputDir,
        `${sanitizeFilename(color)}.pdf`
      );

      console.log(
        `   ⏳ Creating PDF (this may take a while for large files)...`
      );
      await generateSinglePDF(html, filename);

      console.log(`   ✅ Created: ${filename}`);
    }

    console.log("\n🎉 All PDFs created successfully!");
  } catch (error) {
    console.error("❌ Error generating PDFs:", error.message);
    throw error;
  }
}

async function generateHTML(rowsByColor, color) {
  // توليد QR codes بشكل متوازي بكفاءة أعلى
  const batchSize = 100;
  const allPages = [];

  for (let i = 0; i < rowsByColor.length; i += batchSize) {
    const batch = rowsByColor.slice(i, i + batchSize);
    const pages = await Promise.all(
      batch.map(async (row) => {
        const qr = await QRCode.toDataURL(JSON.stringify(row), {
          errorCorrectionLevel: "M", // M بدل H عشان أسرع
          width: 400,
          margin: 1,
        });

        return `<div class="page"><img src="${qr}"/></div>`;
      })
    );
    allPages.push(...pages);
  }

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#fff}
.page{width:100%;height:100vh;display:flex;justify-content:center;align-items:center;page-break-after:always}
.page:last-child{page-break-after:auto}
img{width:400px;height:400px}
</style>
</head>
<body>${allPages.join("")}</body>
</html>`;
}

async function generateSinglePDF(html, filename) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--disable-extensions",
      ],
      // زيادة الـ memory المتاحة
      protocolTimeout: 600000, // 10 دقائق
    });

    const page = await browser.newPage();

    // إعدادات محسّنة للملفات الكبيرة
    await page.setDefaultNavigationTimeout(0); // إلغاء الـ timeout
    await page.setDefaultTimeout(0);

    // تحميل الـ HTML على دفعات
    await page.setContent(html, {
      waitUntil: "load",
      timeout: 0, // بدون حد زمني
    });

    // إنشاء PDF مع إعدادات محسّنة
    await page.pdf({
      path: filename,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: "10px",
        right: "10px",
        bottom: "10px",
        left: "10px",
      },
      timeout: 0, // بدون حد زمني
    });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// Utility functions
function sanitizeFilename(filename) {
  return filename.replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

function escapeHtml(text) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return String(text).replace(/[&<>"']/g, (m) => map[m]);
}

// Main execution
(async () => {
  console.log("🚀 Starting PDF Generation...\n");
  const startTime = Date.now();

  try {
    await generatePDFsByColor();
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n⏱️  Total time: ${duration}s`);
  } catch (error) {
    console.error("\n💥 Fatal error:", error);
    process.exit(1);
  }
})();
