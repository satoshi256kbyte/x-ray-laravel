# ECS Fargate + X-Ray + Laravel + DynamoDB

ALB経由でECS FargateのLaravelアプリにアクセスし、DynamoDBまでのX-Rayトレースを確認するサンプル。

## 前提条件

- AWS CLI設定済み
- Docker Desktop
- Node.js (CDK用)

## デプロイ手順

### 1. AWS CLI設定

```bash
# デフォルトリージョンを東京に設定
aws configure set region ap-northeast-1
```

### 2. CDK初期セットアップ

```bash
cd cdk
npm install -g aws-cdk
npm install
cdk bootstrap
```

### 3. ECRリポジトリ作成

```bash
cdk deploy EcrStack
```

### 4. Dockerイメージビルド・プッシュ

```bash
# AWS アカウントIDを環境変数にセット
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

# ECRログイン
aws ecr get-login-password --region ap-northeast-1 | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.ap-northeast-1.amazonaws.com

# イメージビルド
docker build -t laravel-xray .

# タグ付け（CDK出力のECRRepositoryURIを使用）
docker tag laravel-xray:latest $AWS_ACCOUNT_ID.dkr.ecr.ap-northeast-1.amazonaws.com/laravel-xray:latest

# プッシュ
docker push $AWS_ACCOUNT_ID.dkr.ecr.ap-northeast-1.amazonaws.com/laravel-xray:latest
```

### 5. ECSスタックデプロイ

```bash
cdk deploy XrayEcsStack
```

### 6. 動作確認

1. デプロイ完了後、出力されるALBのDNSにブラウザでアクセス
2. AWS X-Rayコンソールでトレースを確認
3. ALB → ECS → DynamoDBまでのトレースが表示される

## 注意事項

- AWS CLIでアカウントIDを自動取得し環境変数にセット
