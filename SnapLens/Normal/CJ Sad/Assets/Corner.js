//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Texture texture

// Visible bounds measured from the original PNG, excluding transparent margins.
var source = {"width":600,"height":480,"left":73,"bottom":0,"alignRight":false,"visibleWidth":458,"visibleHeight":375,"alignCenter":false};
var sticker = global.scene.createSceneObject('Corner image');
sticker.setParent(script.camera.getSceneObject());
var rect = sticker.createComponent('Component.ScreenTransform');
rect.position = new vec3(0, 0, -10);
rect.offsets = Rect.create(0, 0, 0, 0);
var image = sticker.createComponent('Component.Image');
image.mainMaterial = script.material;
image.mainPass.baseTex = script.texture;
image.stretchMode = StretchMode.Fit;
image.renderOrder = 1;
var lastAspect = 0;

function positionImage() {
    var view = script.camera.getOrthographicSize();
    if (view.x <= 0 || view.y <= 0) return;
    var aspect = view.x / view.y;
    if (aspect === lastAspect) return;
    lastAspect = aspect;
    // Keep the full PNG at its original aspect ratio. Padding may extend off screen.
    var scale = Math.min(0.60 * view.x / source.visibleWidth, 0.46 * view.y / source.visibleHeight);
    var visibleLeft = source.alignCenter ? (1-source.visibleWidth*scale/view.x)/2 : source.alignRight ? 1 - 0.024 - source.visibleWidth * scale / view.x : 0.024;
    var left = -1 + 2 * (visibleLeft - source.left * scale / view.x);
    var bottom = -1 + 2 * (0.004 - source.bottom * scale / view.y);
    rect.anchors = Rect.create(left, left + 2 * source.width * scale / view.x,
                               bottom, bottom + 2 * source.height * scale / view.y);
}
positionImage();
script.createEvent('UpdateEvent').bind(positionImage);
