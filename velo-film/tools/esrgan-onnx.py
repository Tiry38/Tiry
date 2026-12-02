"""Baut modelle/realesrgan_x4plus.onnx aus dem offiziellen Real-ESRGAN-Modell (BSD-3, xinntao/Real-ESRGAN).
pip install torch --index-url https://download.pytorch.org/whl/cpu && pip install spandrel onnx
python tools/esrgan-onnx.py"""
import os, urllib.request, torch, spandrel
d = os.path.join(os.path.dirname(__file__), '..', 'modelle'); os.makedirs(d, exist_ok=True)
pth = os.path.join(d, 'RealESRGAN_x4plus.pth')
if not os.path.exists(pth):
    urllib.request.urlretrieve('https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth', pth)
m = spandrel.ModelLoader().load_from_file(pth).model.eval()
torch.onnx.export(m, torch.rand(1, 3, 64, 64), os.path.join(d, 'realesrgan_x4plus.onnx'), input_names=['input'], output_names=['output'],
                  dynamic_axes={'input': {2: 'h', 3: 'w'}, 'output': {2: 'h4', 3: 'w4'}}, opset_version=17, dynamo=False)
os.remove(pth)
print('ok')
