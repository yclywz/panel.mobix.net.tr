<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobix_dev_note_replies', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('dev_note_id')->index('mobix_dev_note_replies_note_idx');
            $table->unsignedBigInteger('user_id')->nullable()->index('mobix_dev_note_replies_user_idx');
            $table->string('author_name', 120)->nullable();
            $table->string('status', 24)->nullable();
            $table->longText('content');
            $table->boolean('visible_in_seller')->default(true);
            $table->timestamps();

            $table->foreign('dev_note_id')
                ->references('id')
                ->on('mobix_dev_notes')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobix_dev_note_replies');
    }
};
