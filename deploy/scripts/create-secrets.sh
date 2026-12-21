#!/usr/bin/env bash
#
# Creates the `farseer` namespace, the image pull secret and the server
# renderer's Secret. Idempotent: safe to run on every deploy.
#
# The renderer's Secret (`farseer-renderer`: RENDERER_CLIENT_ID and
# RENDERER_CLIENT_SECRET) is Soulseeker's `farseer-renderer` client, whose
# secret Soulseeker's own create-secrets.sh keeps in its `soulseeker-app`
# Secret. It is copied across inside the cluster and never printed. If
# Soulseeker's secret is replaced, run this again (deploy.sh then rolls the
# pods).
#
# Environment:
#   GHCR_USERNAME, GHCR_TOKEN (read:packages)   required
#   NAMESPACE                                   default: farseer
#   SOULSEEKER_NAMESPACE                        default: soulseeker

set -euo pipefail

NAMESPACE="${NAMESPACE:-farseer}"
SOULSEEKER_NAMESPACE="${SOULSEEKER_NAMESPACE:-soulseeker}"

: "${GHCR_USERNAME:?GHCR_USERNAME is required}"
: "${GHCR_TOKEN:?GHCR_TOKEN is required}"

command -v kubectl >/dev/null || { echo "error: kubectl is not installed" >&2; exit 1; }

echo "cluster:   $(kubectl config current-context)"
echo "namespace: ${NAMESPACE}"

kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -

# Rendered client-side and applied, so a re-run updates the token in place.
kubectl create secret docker-registry ghcr \
  --namespace "$NAMESPACE" \
  --docker-server=ghcr.io \
  --docker-username="$GHCR_USERNAME" \
  --docker-password="$GHCR_TOKEN" \
  --dry-run=client -o yaml | kubectl apply -f -

# The renderer's client secret, from Soulseeker's Secret: checked by its length
# only, then piped straight into the new Secret.
SOURCE_KEY='{.data.RENDERER_CLIENT_SECRET}'
if [ "$(kubectl --namespace "$SOULSEEKER_NAMESPACE" get secret soulseeker-app -o jsonpath="$SOURCE_KEY" | wc -c)" -eq 0 ]; then
  echo "error: ${SOULSEEKER_NAMESPACE}/soulseeker-app has no RENDERER_CLIENT_SECRET; run Soulseeker's create-secrets.sh first" >&2
  exit 1
fi
kubectl --namespace "$SOULSEEKER_NAMESPACE" get secret soulseeker-app -o jsonpath="$SOURCE_KEY" \
  | base64 -d \
  | kubectl create secret generic farseer-renderer \
      --namespace "$NAMESPACE" \
      --from-literal=RENDERER_CLIENT_ID=farseer-renderer \
      --from-file=RENDERER_CLIENT_SECRET=/dev/stdin \
      --dry-run=client -o yaml \
  | kubectl apply -f -

echo "Secrets ready in ${NAMESPACE}."
