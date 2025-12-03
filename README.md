# PDF Generator with QR Codes

Generate PDF files organized by color, each containing QR codes for items from a Supabase database.

## Features

✨ **Modern Node.js** - ES Modules with best practices
🔒 **Secure** - Environment variables for sensitive data
📄 **Professional PDFs** - High-quality output with Puppeteer
🎨 **Color-organized** - Separate PDF per color
⚡ **Performance** - Parallel QR generation with Promise.all
🛡️ **Error Handling** - Comprehensive validation and error messages

## Prerequisites

- Node.js >= 18.0.0
- Supabase account and project

## Installation

```bash
npm install
```

## Configuration

1. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

2. Edit `.env` with your Supabase credentials:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key-here
OUTPUT_DIR=./output
TABLE_NAME=items
```

## Database Schema

Your Supabase table should have at least:
- `id` - Item identifier
- `color` - Color category
- `isScanned` - Boolean scan status

## Usage

```bash
# Run the generator
npm start

# Development mode with auto-reload
npm run dev
```

## Output

PDFs are generated in the `output/` directory (or your configured `OUTPUT_DIR`), with one file per color:
- `red.pdf`
- `blue.pdf`
- etc.

Each PDF contains pages with:
- Item ID
- QR code (300x300px)
- Color name
- Scan status

## Project Structure

```
pdf-generator/
├── index.js           # Main application
├── package.json       # Dependencies and scripts
├── .env              # Environment variables (not in git)
├── .env.example      # Environment template
├── .gitignore        # Git ignore rules
├── output/           # Generated PDFs
└── README.md         # Documentation
```

## Error Handling

The application includes:
- Environment variable validation
- Supabase connection error handling
- Empty data checks
- File system error handling
- Graceful browser cleanup

## License

ISC
