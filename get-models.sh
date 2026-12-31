#!/bin/sh
# Fetches the voice models (about 170 MB) into ./models. They run on this Mac only.
set -e
cd "$(dirname "$0")"
get() { # repo file
  out="models/$1/$2"
  [ -s "$out" ] && return 0
  mkdir -p "$(dirname "$out")"
  curl -fL --retry 3 -o "$out.part" "https://huggingface.co/$1/resolve/main/$2"
  mv "$out.part" "$out"
}
K=onnx-community/Kokoro-82M-v1.0-ONNX
for f in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx \
  voices/af_heart.bin voices/af_bella.bin voices/bf_emma.bin voices/am_michael.bin voices/bm_george.bin; do get $K $f; done
W=onnx-community/whisper-base.en
for f in config.json generation_config.json preprocessor_config.json tokenizer.json tokenizer_config.json \
  onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx; do get $W $f; done
