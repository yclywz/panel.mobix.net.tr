<?php

namespace App\Http\Controllers\Mobix;

use App\Http\Controllers\Controller;
use App\Models\Mobix\MobixAutoScript;
use App\Models\Mobix\MobixAutoScriptLog;
use Illuminate\Http\Request;

class MxAutoScriptController extends Controller
{
    public function scriptList(Request $request)
    {
        return MobixAutoScript::with([
            'prodecer' => fn($q) => $q->select('id', 'name'),
        ])
            ->when($request->search, fn($q) => $q->where('name', 'like', '%' . $request->search . '%'))
            ->when($request->has('prodecer_id'), function ($q) use ($request) {
                return is_null($request->prodecer_id)
                    ? $q->whereNull('prodecer_id')
                    : $q->where('prodecer_id', $request->prodecer_id);
            })
            ->orderBy('updated_at', 'desc')
            ->paginate(20);
    }

    public function scriptProducers()
    {
        $agg = MobixAutoScript::selectRaw('prodecer_id, COUNT(*) as script_count, MAX(last_run_at) as last_run_at')
            ->groupBy('prodecer_id')
            ->orderBy('script_count', 'desc')
            ->get();

        $producers = \App\Models\Mobix\MobixProdecer::whereIn(
            'id',
            $agg->whereNotNull('prodecer_id')->pluck('prodecer_id'),
        )->get()->keyBy('id');

        return $agg->map(function ($row) use ($producers) {
            $p = $row->prodecer_id ? $producers->get($row->prodecer_id) : null;
            return [
                'prodecer_id' => $row->prodecer_id,
                'name' => $p->name ?? ($row->prodecer_id ? '(silinmiş üretici)' : 'Atanmamış'),
                'src' => $p->src ?? null,
                'script_count' => (int) $row->script_count,
                'last_run_at' => $row->last_run_at,
            ];
        })->values();
    }

    public function scriptSave(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'cardSelector' => 'required|string',
            'nameSelector' => 'required|string',
            'imageSelector' => 'required|string',
        ]);

        $data = [
            'prodecer_id' => $request->prodecer_id ?: null,
            'name' => $request->name,
            'source_url' => $request->source_url,
            'config' => $request->except([
                'id', 'db_id', 'name', 'prodecer_id', 'source_url',
                'created_at', 'updated_at', 'last_run_at', 'last_result',
            ]),
        ];

        if ($request->db_id) {
            $script = MobixAutoScript::findOrFail($request->db_id);
            $script->update($data);
        } else {
            $script = MobixAutoScript::create($data);
        }

        return $script->fresh();
    }

    public function scriptDelete(Request $request)
    {
        $request->validate(['db_id' => 'required|integer']);
        MobixAutoScript::where('id', $request->db_id)->delete();

        return ['status' => 'success'];
    }

    public function scriptTouch(Request $request)
    {
        $request->validate(['db_id' => 'required|integer']);
        MobixAutoScript::where('id', $request->db_id)->update([
            'last_run_at' => now(),
            'last_result' => $request->result,
        ]);

        return ['status' => 'success'];
    }

    public function logAdd(Request $request)
    {
        $request->validate(['action' => 'required|string|max:50']);

        return MobixAutoScriptLog::create([
            'script_id' => $request->script_id ?: null,
            'prodecer_id' => $request->prodecer_id ?: null,
            'action' => $request->action,
            'message' => mb_substr((string) $request->message, 0, 500),
            'meta' => $request->meta,
            'created_at' => now(),
        ]);
    }

    public function logList(Request $request)
    {
        return MobixAutoScriptLog::where('script_id', $request->script_id)
            ->orderBy('id', 'desc')
            ->paginate(15);
    }
}
