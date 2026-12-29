<!DOCTYPE html>
<html lang="tr">
<head>
    <base href="{{asset('/')}}">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="base-url" content="{{ asset('/') }}">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Admin Paneli</title>
    <link rel="shortcut icon" href="assets/images/mx-logo.png" type="image/x-png">
    @vite(['resources/css/app.css', 'resources/js/app.js'])
    @inertiaHead
</head>
<body class="font-sans antialiased bg-gray-100">
    @inertia
</body>
</html>
