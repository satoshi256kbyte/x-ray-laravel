<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Aws\DynamoDb\DynamoDbClient;

class DemoController extends Controller
{
    public function index()
    {
        $dynamodb = new DynamoDbClient([
            'region' => 'ap-northeast-1',
            'version' => 'latest'
        ]);

        $result = $dynamodb->putItem([
            'TableName' => $_ENV['DYNAMODB_TABLE'] ?? 'xray-demo',
            'Item' => [
                'id' => ['S' => uniqid()],
                'timestamp' => ['S' => date('c')],
                'message' => ['S' => 'Hello from Laravel with X-Ray!']
            ]
        ]);

        return response()->json([
            'status' => 'success',
            'trace_id' => $_SERVER['HTTP_X_AMZN_TRACE_ID'] ?? 'not-found'
        ]);
    }

    public function health()
    {
        return response()->json(['status' => 'healthy']);
    }
}
