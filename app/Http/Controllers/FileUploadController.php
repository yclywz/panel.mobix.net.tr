<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class FileUploadController extends Controller
{
    public function store(Request $request)
    {
        $request->validate([
            'files' => 'required|array',
            'files.*' => 'image|mimes:jpeg,png,jpg,gif,webp,svg|max:20480', // 20MB max per file
        ]);

        $uploadedFiles = [];
        
        if ($request->hasFile('files')) {
            foreach ($request->file('files') as $file) {
                $filename = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
                $path = storage_path('app/public/uploads/' . $filename);

                // Create directory if not exists
                if (!file_exists(storage_path('app/public/uploads'))) {
                    mkdir(storage_path('app/public/uploads'), 0755, true);
                }

                // Move file directly (client already resized it to 2000px max)
                $file->move(storage_path('app/public/uploads'), $filename);

                // Add to uploaded files array
                $uploadedFiles[] = [
                    'id' => uniqid(),
                    'name' => $file->getClientOriginalName(),
                    'url' => asset('storage/uploads/' . $filename),
                    'path' => 'uploads/' . $filename
                ];
            }
        }

        return response()->json([
            'success' => true,
            'files' => $uploadedFiles
        ]);
    }
}
