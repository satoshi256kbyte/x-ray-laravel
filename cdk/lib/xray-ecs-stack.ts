import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

export interface XrayEcsStackProps extends cdk.StackProps {
  repository: ecr.Repository;
}

export class XrayEcsStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: XrayEcsStackProps) {
    super(scope, id, props);

    // VPC
    const vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 1
    });

    // DynamoDB Table
    const table = new dynamodb.Table(this, 'Table', {
      tableName: 'xray-demo',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY
    });

    // ECS Cluster
    const cluster = new ecs.Cluster(this, 'Cluster', { vpc });

    // Task Role
    const taskRole = new iam.Role(this, 'TaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AWSXRayDaemonWriteAccess'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('CloudWatchAgentServerPolicy')
      ],
      inlinePolicies: {
        DynamoDBAccess: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              actions: ['dynamodb:*'],
              resources: [table.tableArn]
            })
          ]
        })
      }
    });

    // Execution Role
    const executionRole = new iam.Role(this, 'ExecutionRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy')
      ]
    });

    // Task Definition
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'TaskDef', {
      memoryLimitMiB: 1024,
      cpu: 256,
      taskRole,
      executionRole,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX
      }
    });

    // Apply removal policy to task definition
    taskDefinition.applyRemovalPolicy(cdk.RemovalPolicy.DESTROY);

    // AWS OpenTelemetry Collector Sidecar
    const otelCollector = taskDefinition.addContainer('aws-otel-collector', {
      image: ecs.ContainerImage.fromRegistry('public.ecr.aws/aws-observability/aws-otel-collector:latest'),
      memoryReservationMiB: 256,
      cpu: 32,
      command: ['--config=/etc/ecs/ecs-xray.yaml'],
      logging: ecs.LogDrivers.awsLogs({ 
        streamPrefix: 'ecs',
        logGroup: new logs.LogGroup(this, 'OtelCollectorLogGroup', {
          logGroupName: '/ecs/xray-ecs-laravel-otel-collector',
          removalPolicy: cdk.RemovalPolicy.DESTROY
        })
      }),
      essential: true
    });

    // App Container
    const appContainer = taskDefinition.addContainer('app', {
      image: ecs.ContainerImage.fromRegistry('202633084296.dkr.ecr.ap-northeast-1.amazonaws.com/laravel-xray:latest'),
      memoryReservationMiB: 512,
      cpu: 192,
      portMappings: [{ containerPort: 80 }],
      environment: {
        DYNAMODB_TABLE: table.tableName
      },
      logging: ecs.LogDrivers.awsLogs({ 
        streamPrefix: 'ecs',
        logGroup: new logs.LogGroup(this, 'AppLogGroup', {
          logGroupName: '/ecs/xray-ecs-laravel-app',
          removalPolicy: cdk.RemovalPolicy.DESTROY
        })
      }),
      essential: true
    });

    // App depends on OTel collector
    appContainer.addContainerDependencies({
      container: otelCollector,
      condition: ecs.ContainerDependencyCondition.START
    });

    // ECS Service
    const service = new ecs.FargateService(this, 'Service', {
      cluster,
      taskDefinition,
      desiredCount: 1,
      assignPublicIp: true
    });

    // ALB
    const alb = new elbv2.ApplicationLoadBalancer(this, 'ALB', {
      vpc,
      internetFacing: true
    });

    const listener = alb.addListener('Listener', { port: 80 });
    listener.addTargets('Targets', {
      port: 80,
      targets: [service.loadBalancerTarget({
        containerName: 'app',
        containerPort: 80
      })],
      healthCheck: {
        path: '/',
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 10,
        timeout: cdk.Duration.seconds(30),
        interval: cdk.Duration.seconds(60)
      }
    });

    new cdk.CfnOutput(this, 'LoadBalancerDNS', {
      value: alb.loadBalancerDnsName
    });
  }
}
