"""Make the shipped model: Conv weights to uint8 (dynamic quantisation), except the six side-output convs which stay
float32 (that lifted the worst photo's mask IoU from 0.89 to 0.95). Result: isnet-u8x.onnx -> split-model.py.
Other variants tried for the report: all-conv uint8, int8; fp16 conversion produced an invalid graph."""
import onnx
from onnxruntime.quantization import quantize_dynamic, QuantType
src = "catalogue/cache/imagepipe/models/isnet-general-use/isnet-general-use.onnx"
m = onnx.load(src)
keep = [n.name for n in m.graph.node if n.op_type == "Conv" and "side" in n.name]
quantize_dynamic(src, "isnet-u8x.onnx", op_types_to_quantize=["Conv"], weight_type=QuantType.QUInt8, nodes_to_exclude=keep)
