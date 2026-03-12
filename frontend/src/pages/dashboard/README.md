# File Operations Module

This module provides comprehensive import and export functionality for subscriber tokens in the NotifySuite application.

## Features

### Import Tokens
- **CSV File Upload**: Drag and drop or click to upload CSV files
- **File Validation**: Automatic validation of file type, size, and format
- **Progress Tracking**: Real-time upload progress with percentage indicator
- **Batch Processing**: Efficient handling of large files with streaming support
- **Error Handling**: Detailed error reporting with specific row-level errors
- **Sample Template**: Downloadable CSV template with all required columns

### Export Tokens
- **Multiple Formats**: Export to CSV or JSON format
- **Advanced Filtering**: Filter by token type, subscriber status, country, platform, browser, and date range
- **Customizable Output**: Include/exclude device information and usage history
- **Streaming Export**: Efficient handling of large datasets
- **Automatic Download**: Files are automatically downloaded with descriptive filenames

## CSV Format

The import CSV should include these columns:

```csv
token,ip,country,state,browser_name,operating_system,platform,created_at,version,endpoint,p256dh,auth,url,active
```

### Required Fields
- `token`: The device token (required)

### Optional Fields
- `ip`: IP address of the device
- `country`: Country code or name
- `state`: State or region
- `browser_name`: Browser name (e.g., Chrome, Safari)
- `operating_system`: OS name (e.g., Windows, macOS, iOS)
- `platform`: Platform type (e.g., Desktop, Mobile, Tablet)
- `created_at`: Token creation date (ISO format)
- `version`: App version
- `endpoint`: Web push endpoint URL
- `p256dh`: Web push public key
- `auth`: Web push authentication secret
- `url`: Associated URL
- `active`: Active status (1/true or 0/false)

## File Size Limits

- **Maximum file size**: 100MB
- **Recommended batch size**: 500 tokens per batch for optimal performance
- **Large file handling**: Automatic streaming for files over 10MB

## Performance Features

### Import Optimizations
- Streaming CSV parsing for large files
- Batch processing with bulk database operations
- Memory-efficient processing
- Progress tracking and logging
- Error recovery and reporting

### Export Optimizations
- Streaming export for datasets over 10,000 tokens
- Chunked queries to prevent memory issues
- Incremental CSV/JSON building
- Configurable batch sizes

## Usage

1. Navigate to the project dashboard
2. Click on "File Operations" in the Management section
3. Choose between Import or Export tabs
4. For import: Upload a CSV file and click "Import Tokens"
5. For export: Configure filters and options, then click "Export Tokens"

## Error Handling

The system provides comprehensive error handling:

- **File validation errors**: Invalid file type, size, or format
- **Data validation errors**: Missing required fields, invalid data types
- **Database errors**: Duplicate tokens, constraint violations
- **Network errors**: Connection issues, timeout handling
- **Progress tracking**: Real-time feedback on import/export status

## Security

- File type validation to prevent malicious uploads
- Size limits to prevent resource exhaustion
- Input sanitization and validation
- Proper error handling without exposing sensitive information 