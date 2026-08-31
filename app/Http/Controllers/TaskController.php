<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TaskController extends Controller
{
    public function index()
    {
        return Inertia::render('Tasks/Index', [
            'tasks' => [
                [
                    'id' => 1,
                    'title' => 'test',
                    'description' => 'asd asdad',
                    'status' => 1
                ],
                [
                    'id' => 2,
                    'title' => 'test',
                    'description' => 'asd asdad',
                    'status' => 1
                ]
            ]
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        //Task::create($validated);

        return redirect()->back()->with('success', 'Görev eklendi.');
    }

    public function update(Request $request, Task $task)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'status' => 'boolean'
        ]);

        $task->update($validated);

        return redirect()->back()->with('success', 'Görev güncellendi.');
    }

    public function destroy(Task $task)
    {
        $task->delete();

        return redirect()->back()->with('success', 'Görev silindi.');
    }
}
