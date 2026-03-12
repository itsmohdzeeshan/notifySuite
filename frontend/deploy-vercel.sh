#!/bin/bash

echo "🚀 Deploying NotifySuite Frontend to Vercel..."

# Clean previous build
echo "🧹 Cleaning previous build..."
rm -rf dist

# Build the application
echo "🔨 Building application..."
npm run build

# Check if build was successful
if [ ! -d "dist" ]; then
    echo "❌ Build failed! No dist directory found."
    exit 1
fi

# Verify assets are in place
echo "✅ Verifying assets..."
if [ ! -f "dist/assets/logo/image.png" ]; then
    echo "❌ Logo asset not found in build output!"
    exit 1
fi

if [ ! -f "dist/index.html" ]; then
    echo "❌ Index.html not found in build output!"
    exit 1
fi

echo "✅ Build verification successful!"

# Show build summary
echo "📊 Build Summary:"
echo "   - Index.html: $(ls -lh dist/index.html | awk '{print $5}')"
echo "   - CSS: $(ls -lh dist/assets/*.css | awk '{print $5}')"
echo "   - JS: $(ls -lh dist/assets/*.js | awk '{print $5}')"
echo "   - Logo: $(ls -lh dist/assets/logo/image.png | awk '{print $5}')"

echo ""
echo "🎉 Ready for deployment!"
echo "   - Commit and push to trigger Vercel deployment"
echo "   - Or run 'vercel --prod' to deploy manually"
echo ""
echo "📝 Next steps:"
echo "   1. git add ."
echo "   2. git commit -m 'Fix Vercel routing and assets'"
echo "   3. git push origin main"