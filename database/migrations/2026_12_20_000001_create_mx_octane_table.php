<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mx_octane')) {
            return;
        }

        Schema::create('mx_octane', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('project_path', 500)->nullable();
            $table->string('server', 32)->default('swoole');
            $table->string('octane_host', 120)->default('127.0.0.1');
            $table->unsignedInteger('octane_port');
            $table->unsignedSmallInteger('workers')->nullable();
            $table->unsignedSmallInteger('task_workers')->nullable();
            $table->unsignedInteger('max_requests')->nullable();
            $table->boolean('https')->default(false);
            $table->boolean('watch')->default(false);
            $table->boolean('status')->default(true);
            $table->string('last_action', 32)->nullable();
            $table->timestamp('last_action_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['octane_host', 'octane_port'], 'mx_octane_host_port_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mx_octane');
    }
};
