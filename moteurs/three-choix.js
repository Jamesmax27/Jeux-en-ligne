// Liste des classes de Three.js gardées dans moteurs/three.js. À refaire seulement pour changer de version ou
// ajouter une classe (hors du dépôt, dans un dossier vide), puis remettre l'en-tête de licence en tête du fichier :
//   npm install three@0.187 esbuild
//   npx esbuild three-choix.js --bundle --minify --target=es2019 --format=iife --supported:template-literal=false --legal-comments=none --outfile=three.js
import { Scene, Group, Object3D, Mesh, InstancedMesh, Points, Line, LineSegments, Sprite,
  PerspectiveCamera, OrthographicCamera, WebGLRenderer, WebGLRenderTarget,
  Color, Fog, FogExp2, Vector2, Vector3, Vector4, Quaternion, Euler, Matrix3, Matrix4, Box3, Sphere, Plane, Ray, Raycaster, MathUtils, Clock,
  BufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, TorusKnotGeometry, CapsuleGeometry, PlaneGeometry, CircleGeometry, RingGeometry,
  IcosahedronGeometry, OctahedronGeometry, DodecahedronGeometry, TetrahedronGeometry, LatheGeometry, TubeGeometry, ExtrudeGeometry, ShapeGeometry,
  Shape, Path, CatmullRomCurve3, QuadraticBezierCurve3, CubicBezierCurve3,
  MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshToonMaterial, MeshDepthMaterial, MeshNormalMaterial, ShaderMaterial, PointsMaterial, LineBasicMaterial, SpriteMaterial,
  AmbientLight, HemisphereLight, DirectionalLight, PointLight, SpotLight,
  CanvasTexture, DataTexture, Texture,
  BackSide, FrontSide, DoubleSide, AdditiveBlending, NormalBlending, MultiplyBlending, SRGBColorSpace, LinearSRGBColorSpace, NoToneMapping, ACESFilmicToneMapping, AgXToneMapping,
  PCFShadowMap, BasicShadowMap, VSMShadowMap, RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping, LinearFilter, NearestFilter, LinearMipmapLinearFilter,
  HalfFloatType, UnsignedByteType, FloatType, RGBAFormat, RedFormat, DynamicDrawUsage, StaticDrawUsage } from 'three';
window.THREE = { Scene, Group, Object3D, Mesh, InstancedMesh, Points, Line, LineSegments, Sprite,
  PerspectiveCamera, OrthographicCamera, WebGLRenderer, WebGLRenderTarget,
  Color, Fog, FogExp2, Vector2, Vector3, Vector4, Quaternion, Euler, Matrix3, Matrix4, Box3, Sphere, Plane, Ray, Raycaster, MathUtils, Clock,
  BufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, TorusKnotGeometry, CapsuleGeometry, PlaneGeometry, CircleGeometry, RingGeometry,
  IcosahedronGeometry, OctahedronGeometry, DodecahedronGeometry, TetrahedronGeometry, LatheGeometry, TubeGeometry, ExtrudeGeometry, ShapeGeometry,
  Shape, Path, CatmullRomCurve3, QuadraticBezierCurve3, CubicBezierCurve3,
  MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshToonMaterial, MeshDepthMaterial, MeshNormalMaterial, ShaderMaterial, PointsMaterial, LineBasicMaterial, SpriteMaterial,
  AmbientLight, HemisphereLight, DirectionalLight, PointLight, SpotLight,
  CanvasTexture, DataTexture, Texture,
  BackSide, FrontSide, DoubleSide, AdditiveBlending, NormalBlending, MultiplyBlending, SRGBColorSpace, LinearSRGBColorSpace, NoToneMapping, ACESFilmicToneMapping, AgXToneMapping,
  PCFShadowMap, BasicShadowMap, VSMShadowMap, RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping, LinearFilter, NearestFilter, LinearMipmapLinearFilter,
  HalfFloatType, UnsignedByteType, FloatType, RGBAFormat, RedFormat, DynamicDrawUsage, StaticDrawUsage };
