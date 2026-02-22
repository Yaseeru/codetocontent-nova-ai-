#!/bin/bash

# Script to help update remaining services from Gemini to Nova
# Run this from the project root directory

echo "🔄 Updating services to use Nova instead of Gemini..."
echo ""

# Array of services to update
services=(
    "backend/src/services/AnalysisService.ts"
    "backend/src/services/VoiceAnalysisService.ts"
    "backend/src/services/StyleDeltaExtractionService.ts"
    "backend/src/services/VisualSnapshotService.ts"
)

# Backup directory
backup_dir="backup_$(date +%Y%m%d_%H%M%S)"
mkdir -p "$backup_dir"

echo "📦 Creating backups in $backup_dir..."
for service in "${services[@]}"; do
    if [ -f "$service" ]; then
        cp "$service" "$backup_dir/"
        echo "  ✓ Backed up $(basename $service)"
    fi
done
echo ""

echo "🔧 Updating imports..."
for service in "${services[@]}"; do
    if [ -f "$service" ]; then
        # Update import statement
        sed -i.bak "s/import { GoogleGenAI } from '@google\/genai';/import { NovaService, NovaResponse } from '.\/NovaService';/g" "$service"
        rm "${service}.bak" 2>/dev/null
        echo "  ✓ Updated imports in $(basename $service)"
    fi
done
echo ""

echo "✅ Import updates complete!"
echo ""
echo "⚠️  MANUAL STEPS REQUIRED:"
echo ""
echo "You still need to manually update each service file:"
echo ""
echo "1. Update the constructor:"
echo "   OLD: constructor(apiKey: string) { this.ai = new GoogleGenAI({ apiKey }); }"
echo "   NEW: constructor() { this.novaService = new NovaService(); }"
echo ""
echo "2. Update the class property:"
echo "   OLD: private ai: GoogleGenAI;"
echo "   NEW: private novaService: NovaService;"
echo ""
echo "3. Update API calls:"
echo "   OLD: const response = await this.ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });"
echo "   NEW: const response: NovaResponse = await this.novaService.generateContent({ prompt, temperature: 0.7, maxTokens: 4096 });"
echo ""
echo "4. Update response handling:"
echo "   OLD: const text = response.text;"
echo "   NEW: const text = response.text; // Already correct!"
echo ""
echo "Files to update:"
for service in "${services[@]}"; do
    echo "  - $service"
done
echo ""
echo "💾 Backups saved in: $backup_dir"
echo ""
echo "📖 See STEP_BY_STEP_MIGRATION.md for detailed instructions"
