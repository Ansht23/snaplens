// Generates the native scene using the serialization of Snap's MIT sample.
const fs=require('fs'),path=require('path'),{randomUUID:uuid}=require('crypto');
const base=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
const write=(p,s)=>{fs.mkdirSync(path.dirname(path.join(base,p)),{recursive:true});fs.writeFileSync(path.join(base,p),s);};
const zero='00000000-0000-0000-0000-000000000000';
function meta(p,type,importer,id){write(p+'.meta',`- !<AssetImportMetadata/${uuid()}>\n  ImportedAssetIds:\n    ${type}: !<reference> ${id}\n  ImporterName: ${importer}\n  PrimaryAsset: !<reference> ${id}\n  PackageType: NotAPackage\n  LegacyPackagePolicy: ~\n  ExtraData:\n    {}\n  AssetDataMap:\n    {}\n  DependentFiles:\n    []\n  ImporterSettings: !<AssetImporterSettings>\n    {}\n  CompressionSettings: !<own> ${zero}\n`);}
const scene='0a1ccb1a-fe88-4fbb-9883-e3af3c75fd99',render='923415f5-4245-4675-ade1-6d69d6d23e71';
const game=uuid(),engine=uuid(),root=uuid(),component=uuid();
for(const [name,id] of [['Game',game],['Cricket',engine]]){
 let s=read('reference/AccessJSfromJS_ComponentA.js.meta');const ids=[...new Set(s.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g))].filter(x=>x!==zero);
 ids.forEach(old=>{s=s.split(old).join(old==='7dcfd479-586d-4fc3-8c36-3e2970d0be39'?id:uuid());});write('Assets/Scripts/'+name+'.js.meta',s);
}
write('Assets/Materials/Arcade.ss_graph.meta',read('reference/SWIS_flat_color.ss_graph.meta'));
let material=read('reference/SWIS_tile.mat').replace('DepthWrite: true','DepthWrite: false').replace('DepthTest: true','DepthTest: false').replace('CullMode: Back','CullMode: None');
// Retain depth testing so court, actors and interface compose predictably.
material=material.replace('DepthWrite: false','DepthWrite: true').replace('DepthTest: false','DepthTest: true');
write('Assets/Materials/Arcade.mat',material);
const materialId=material.match(/Material\/([^>]+)/)[1];meta('Assets/Materials/Arcade.mat','Material','MaterialImporter',materialId);
let rt=read('reference/Render Target.renderTarget').replace('ClearColorOption: BackgroundTexture','ClearColorOption: CustomColor').replace('996c6f4e-b2ad-4117-9e3e-3db82e6e97f5',zero);
write('Assets/Rendering/Screen.renderTarget',rt);write('Assets/Rendering/Screen.renderTarget.meta',read('reference/Render Target.renderTarget.meta'));
const audio={};
for(const [name,freq,duration] of [['hit',520,0.12],['boundary',660,0.8],['wicket',180,0.45]]){
 const count=Math.floor(22050*duration),buf=Buffer.alloc(44+count*2);buf.write('RIFF');buf.writeUInt32LE(36+count*2,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(22050,24);buf.writeUInt32LE(44100,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(count*2,40);
 for(let i=0;i<count;i++){let t=i/22050,f=name==='boundary'?freq*[1,1.25,1.5,2][Math.min(3,Math.floor(t*5))]:freq*(1-t*0.65);let sample=Math.sin(t*f*Math.PI*2)*Math.exp(-t*(name==='hit'?32:4))*0.45;buf.writeInt16LE(Math.round(sample*32767),44+i*2);}
 fs.writeFileSync(path.join(base,'Assets/Audio/'+name+'.wav'),buf);audio[name]=uuid();meta('Assets/Audio/'+name+'.wav','FileAudioTrack','FileAudioTrackImporter',audio[name]);
}
const cameraObject='00000000-0000-0065-0000-000000000064',camera='00000000-0000-0065-0000-000000000065';
const sample=read('reference/Scene.scene');let cam=sample.slice(sample.indexOf('- !<Camera/'),sample.indexOf('- !<SceneObject/0005641c'));
cam=cam.replace('CameraType: Perspective','CameraType: Orthographic').replace('Mode: None','Mode: Color').replace('Aspect: 1.000000','Aspect: 0.562500');
function object(id,name,components,z){return `- !<SceneObject/${id}>\n  PrefabRemaps:\n    []\n  Name: ${name}\n  Enabled: true\n  Layers: 1\n  LocalTransform: !<TransformEntity>\n    Position: {x: 0.000000, y: 0.000000, z: ${z}.000000}\n    Rotation: {x: 0.000000, y: 0.000000, z: 0.000000}\n    Scale: {x: 1.000000, y: 1.000000, z: 1.000000}\n    HasSegmentScaleCompensation: false\n  Children:\n    []\n  Components:\n${components.map(x=>'    - !<own> '+x).join('\n')}\n`;}
let sceneText=`- !<Scene/${scene}>\n  PackagePath: ""\n  objects:\n    - !<own> ${cameraObject}\n    - !<own> ${root}\n  layers: !<Layers/${uuid()}>\n    userLayers:\n      []\n    HasOrtho: true\n  RenderOutput: !<reference> ${render}\n  RenderPreviewOutput: !<reference> ${render}\n  RenderOverlayOutput: !<reference> ${zero}\n  PhysicsRootWorldSettings: !<reference> ${zero}\n`+object(cameraObject,'Portrait Camera',[camera],40)+cam+object(root,'Gully Cricket',[component],0);
const fontId=read('Assets/Fonts/Arcade.ttf.meta').match(/Font: !<reference> ([^\s]+)/)[1];
const inputs={material:materialId,camera:camera,font:fontId,hitSound:audio.hit,boundarySound:audio.boundary,wicketSound:audio.wicket};
sceneText+=`- !<ScriptComponent/${component}>\n  PrefabRemaps:\n    []\n  Name: Gully Cricket Runtime\n  Enabled: true\n  ScriptAsset: !<reference> ${game}\n  ScriptInputsDefault:\n${Object.keys(inputs).map(k=>'    '+k+': false').join('\n')}\n  ScriptTypesDefault:\n    {}\n  ScriptInputs:\n    "":\n${Object.entries(inputs).map(([k,id])=>'      '+k+': !<reference> '+id).join('\n')}\n  ScriptTypes:\n    "":\n      {}\n`;
write('Assets/Scene.scene',sceneText);write('Assets/Scene.scene.meta',read('reference/Scene.scene.meta'));
let project=read('reference/sample.esproj').replace('lensName: CropExample','lensName: Gully Cricket').replace('    - EXPERIMENTAL_API','    []').replace('    - Spectacles','    - Snapchat');
// Preserve the source format's truthful writer version; Lens Studio upgrades on open.
project=project.replace(/documentId: .*/,'documentId: '+uuid()).replace(/originalDocumentId: .*/,'originalDocumentId: '+uuid());
write('PocketPowerplay.esproj',project);write('THIRD_PARTY_LICENSES.md',read('reference/LICENSE.md'));
console.log('Generated native project, scene, metadata and original PCM sound assets.');
