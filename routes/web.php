<?php

use App\Http\Controllers\DemoController;

Route::get('/', [DemoController::class, 'index']);
Route::get('/health', [DemoController::class, 'health']);
