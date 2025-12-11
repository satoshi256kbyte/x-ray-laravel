#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { EcrStack } from '../lib/ecr-stack';
import { XrayEcsStack } from '../lib/xray-ecs-stack';

const app = new cdk.App();

const ecrStack = new EcrStack(app, 'EcrStack', {
  env: { region: 'ap-northeast-1' }
});

const xrayEcsStack = new XrayEcsStack(app, 'XrayEcsStack', {
  repository: ecrStack.repository,
  env: { region: 'ap-northeast-1' }
});

xrayEcsStack.addDependency(ecrStack);
