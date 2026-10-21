# deploy-ssm.sh

**Location:** `platform/scripts/deploy-ssm.sh`
**Type:** Bash (requires the AWS CLI configured with SSM permissions)

## Purpose

Deploy GovUX to a remote EC2 instance via **AWS SSM Run Command**, without
SSHing in. Unlike `aws ssm wait`, this script polls with a configurable timeout
and streams status updates so you can see progress live.

It runs `docker compose -f docker-compose.prod.yml up -d --build --remove-orphans`
on the target instance under the configured app directory.

## Usage

```bash
./scripts/deploy-ssm.sh                      # defaults
./scripts/deploy-ssm.sh --timeout 900        # wait up to 15 min
./scripts/deploy-ssm.sh --no-build           # skip rebuild
./scripts/deploy-ssm.sh --region ap-south-1 --instance i-0abc123
```

## Arguments

| Argument | Default | Meaning |
|----------|---------|---------|
| `--timeout <seconds>` | `600` | Local poll timeout (the command may keep running on the instance after a local timeout). |
| `--no-build` | off | Skip the image rebuild on the instance. |
| `--region <region>` | `ap-south-2` | AWS region. |
| `--instance <id>` | `i-0cc2319aa694bef7a` | Target EC2 instance id. |

## Environment

| Variable | Default | Meaning |
|----------|---------|---------|
| `GOVUX_DEPLOY_REGION` | `ap-south-2` | Same as `--region`. |
| `GOVUX_DEPLOY_INSTANCE` | `i-0cc2319aa694bef7a` | Same as `--instance`. |
| `GOVUX_DEPLOY_TIMEOUT` | `600` | Same as `--timeout`. |

> The default instance id and region are hard-coded for this project's current
> environment. Override them for any other target — don't assume they're right.

## Behaviour / fixed values

- Polls every **15s**.
- App dir on the instance: `/opt/govux/app/platform`
- Env file on the instance: `/opt/govux/config/.env`

## Exit codes

| Code | Meaning |
|------|---------|
| `0` | SSM command reported `Success`; prints the last 2000 chars of stdout. |
| `1` | SSM command `Failed`/`TimedOut`/`Cancelled`; prints stderr. |
| `2` | **Local** timeout — the command may still be running on the instance. The script prints the exact `aws ssm get-command-invocation` command to check manually. |
