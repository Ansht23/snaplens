//@component
//@input Asset.Material material
//@input Component.Camera camera
//@input Asset.Texture texture

// Visible bounds measured from the original PNG, excluding transparent margins.
var source = {"width":600,"height":572,"left":103,"bottom":0,"visibleWidth":425,"visibleHeight":497};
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
    var scale = Math.min(0.5418 * view.x / source.visibleWidth, 0.4116 * view.y / source.visibleHeight);
    var left = -1 + 2 * (0.024 - source.left * scale / view.x);
    var bottom = -1 + 2 * (0.004 - source.bottom * scale / view.y);
    rect.anchors = Rect.create(left, left + 2 * source.width * scale / view.x,
                               bottom, bottom + 2 * source.height * scale / view.y);
}
positionImage();
script.createEvent('UpdateEvent').bind(positionImage);
