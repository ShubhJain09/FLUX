"""Original procedural night-city still for the FLUX hero (interim fallback until licensed footage). Fresh scene; no external assets."""
import sys, bpy, math, random
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
out, width, height, samples = argv[0], int(argv[1]), int(argv[2]), int(argv[3])
random.seed(8)
scene = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scene.render.engine = "CYCLES"; scene.cycles.samples = samples; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"; scene.view_settings.exposure = -0.4
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = True
    scene.cycles.device = "GPU"
except Exception as e: print("GPU unavailable", e)
print("FLUX device", scene.cycles.device, [d.name for d in bpy.context.preferences.addons["cycles"].preferences.devices if d.use])

def mat(name, base=(0.01, 0.01, 0.012), rough=0.8, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*base, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = strength
    return m, b

# World: deep blue-graphite night with a faint warm horizon glow and thin haze for depth.
world = bpy.data.worlds.new("Night"); scene.world = world; world.use_nodes = True
wn, wl = world.node_tree.nodes, world.node_tree.links
bg = next(n for n in wn if n.type == "BACKGROUND")
grad = wn.new("ShaderNodeTexGradient"); grad.gradient_type = "LINEAR"
coord = wn.new("ShaderNodeTexCoord"); mapping = wn.new("ShaderNodeMapping"); mapping.inputs["Rotation"].default_value = (0, math.radians(90), 0)
ramp = wn.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.46; ramp.color_ramp.elements[0].color = (0.030, 0.020, 0.024, 1)
ramp.color_ramp.elements[1].position = 0.62; ramp.color_ramp.elements[1].color = (0.004, 0.006, 0.012, 1)
wl.new(coord.outputs["Generated"], mapping.inputs["Vector"]); wl.new(mapping.outputs["Vector"], grad.inputs["Vector"])
wl.new(grad.outputs["Fac"], ramp.inputs["Fac"]); wl.new(ramp.outputs["Color"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 1.0

ground_mat, _ = mat("Ground", (0.006, 0.006, 0.007), 0.9)
bpy.ops.mesh.primitive_plane_add(size=6000); bpy.context.active_object.data.materials.append(ground_mat)

# Facades: dark graphite with a window grid in world space (metres); each window is randomly lit warm or cool.
def facade(name, glow, strength, bias):
    m, b = mat(name, (0.010, 0.010, 0.012), 0.75)
    n, l = m.node_tree.nodes, m.node_tree.links
    geo = n.new("ShaderNodeNewGeometry"); brick = n.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 0.7; brick.inputs["Mortar Size"].default_value = 0.03
    brick.inputs["Brick Width"].default_value = 0.42; brick.inputs["Row Height"].default_value = 0.3
    brick.inputs["Bias"].default_value = bias
    brick.inputs["Color1"].default_value = (1, 1, 1, 1); brick.inputs["Color2"].default_value = (0, 0, 0, 1); brick.inputs["Mortar"].default_value = (0, 0, 0, 1)
    # Project the window grid onto (along-wall, height) so vertical facades get rows of windows, not stripes.
    sep = n.new("ShaderNodeSeparateXYZ"); comb = n.new("ShaderNodeCombineXYZ"); along = n.new("ShaderNodeMath"); along.operation = "ADD"
    l.new(geo.outputs["Position"], sep.inputs["Vector"]); l.new(sep.outputs["X"], along.inputs[0]); l.new(sep.outputs["Y"], along.inputs[1])
    l.new(along.outputs["Value"], comb.inputs["X"]); l.new(sep.outputs["Z"], comb.inputs["Y"])
    l.new(comb.outputs["Vector"], brick.inputs["Vector"])
    lit = n.new("ShaderNodeRGBToBW"); l.new(brick.outputs["Color"], lit.inputs["Color"])
    scale = n.new("ShaderNodeMath"); scale.operation = "MULTIPLY"; scale.inputs[1].default_value = strength
    l.new(lit.outputs["Val"], scale.inputs[0]); l.new(scale.outputs["Value"], b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = (*glow, 1)
    return m
facades = [facade("Facade warm", (1.0, 0.64, 0.36), 1.6, 0.72), facade("Facade cool", (0.72, 0.84, 1.0), 1.3, 0.76), facade("Facade dim", (0.95, 0.88, 0.78), 0.9, 0.82)]

# City grid: blocks separated by streets; avenues every 4 blocks carry the brightest traffic.
BLOCK, STREET = 38.0, 14.0
pitch = BLOCK + STREET
roads_x, roads_y = [], []
import time; T0 = time.time()
for i in range(-12, 13):
    for j in range(-2, 30):
        cx, cy = i * pitch, j * pitch
        for k in range(random.choice((1, 2, 2, 3))):
            w, d = random.uniform(10, 18), random.uniform(10, 18)
            ox, oy = random.uniform(-BLOCK / 2 + w / 2, BLOCK / 2 - w / 2), random.uniform(-BLOCK / 2 + d / 2, BLOCK / 2 - d / 2)
            far = max(0.0, j / 40)
            h = random.uniform(8, 40) * (1 + 1.6 * far) * (1.7 if random.random() < 0.08 else 1)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(cx + ox, cy + oy, h / 2))
            ob = bpy.context.active_object; ob.scale = (w, d, h)
            ob.data.materials.append(random.choice(facades))
print('FLUX built buildings', round(time.time() - T0, 1)); T0 = time.time()
for i in range(-12, 13): roads_x.append(i * pitch + pitch / 2)
for j in range(-2, 30): roads_y.append(j * pitch + pitch / 2)

# Traffic: dashed emissive light streaks (warm tail lights one way, cool-white headlights the other).
def streak_mat(name, color, strength, scale):
    m, b = mat(name, (0, 0, 0), 1.0)
    n, l = m.node_tree.nodes, m.node_tree.links
    tc = n.new("ShaderNodeNewGeometry"); noise = n.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = scale; noise.inputs["Detail"].default_value = 1
    wave = noise
    gate = n.new("ShaderNodeMath"); gate.operation = "GREATER_THAN"; gate.inputs[1].default_value = 0.58
    l.new(tc.outputs["Position"], noise.inputs["Vector"]); l.new(wave.outputs["Fac"], gate.inputs[0])
    s = n.new("ShaderNodeMath"); s.operation = "MULTIPLY"; s.inputs[1].default_value = strength
    l.new(gate.outputs["Value"], s.inputs[0]); l.new(s.outputs["Value"], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (*color, 1)
    return m
tail = streak_mat("Tail lights", (1.0, 0.16, 0.07), 14.0, 0.09)
head = streak_mat("Head lights", (1.0, 0.92, 0.80), 11.0, 0.10)
lamp = streak_mat("Street lamps", (1.0, 0.66, 0.30), 6.0, 0.6)
def strip(x0, y0, x1, y1, width, material, z=0.15):
    mid = Vector(((x0 + x1) / 2, (y0 + y1) / 2, z)); length = (Vector((x1, y1, 0)) - Vector((x0, y0, 0))).length
    bpy.ops.mesh.primitive_plane_add(size=1, location=mid)
    ob = bpy.context.active_object; ob.scale = (width, length, 1) if abs(x1 - x0) < 1e-6 else (length, width, 1)
    ob.data.materials.append(material)
span_y = (-2 * pitch, 30 * pitch); span_x = (-12 * pitch, 13 * pitch)
for idx, x in enumerate(roads_x):
    major = idx % 4 == 2
    strip(x - 2.2, span_y[0], x - 2.2, span_y[1], 1.2 if major else 0.6, tail)
    strip(x + 2.2, span_y[0], x + 2.2, span_y[1], 1.2 if major else 0.6, head)
    strip(x + 6.0, span_y[0], x + 6.0, span_y[1], 0.4, lamp, 0.2)
for idx, y in enumerate(roads_y):
    major = idx % 5 == 1
    strip(span_x[0], y - 2.2, span_x[1], y - 2.2, 1.2 if major else 0.6, tail)
    strip(span_x[0], y + 2.2, span_x[1], y + 2.2, 1.2 if major else 0.6, head)

# Camera: from a high ledge, looking across the grid toward the horizon; subject weighted to the right of frame.
cam_data = bpy.data.cameras.new("City"); cam_data.lens = 32; cam_data.dof.use_dof = True; cam_data.dof.focus_distance = 320; cam_data.dof.aperture_fstop = 3.2
cam = bpy.data.objects.new("City", cam_data); scene.collection.objects.link(cam); scene.camera = cam
cam.location = (-60, -190, 120)
cam.rotation_euler = (Vector((90, 420, 10)) - cam.location).to_track_quat("-Z", "Y").to_euler()
print('FLUX built roads', round(time.time() - T0, 1)); T0 = time.time()
scene.view_layers[0].use_pass_mist = True
scene.world.mist_settings.start = 140; scene.world.mist_settings.depth = 1400; scene.world.mist_settings.falloff = "QUADRATIC"
scene.use_nodes = True
tree = scene.node_tree if hasattr(scene, "node_tree") and scene.node_tree else None
if tree is None:
    tree = bpy.data.node_groups.new("FLUX Compositor", "CompositorNodeTree"); scene.compositing_node_group = tree
for node in list(tree.nodes): tree.nodes.remove(node)
rl = tree.nodes.new("CompositorNodeRLayers")
mix = tree.nodes.new("CompositorNodeMixRGB") if hasattr(bpy.types, "CompositorNodeMixRGB") else tree.nodes.new("ShaderNodeMix")
haze = (0.035, 0.040, 0.060, 1)
try:
    mix.blend_type = "MIX"; tree.links.new(rl.outputs["Mist"], mix.inputs[0]); tree.links.new(rl.outputs["Image"], mix.inputs[1]); mix.inputs[2].default_value = haze; mixed = mix.outputs[0]
except Exception:
    mix.data_type = "RGBA"; tree.links.new(rl.outputs["Mist"], mix.inputs["Factor"]); tree.links.new(rl.outputs["Image"], mix.inputs["A"]); mix.inputs["B"].default_value = haze; mixed = mix.outputs["Result"]
out_node = None
for kind in ("CompositorNodeComposite", "NodeGroupOutput"):
    try: out_node = tree.nodes.new(kind); break
    except Exception: pass
if out_node.bl_idname == "NodeGroupOutput" and not tree.interface.items_tree:
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
tree.links.new(mixed, out_node.inputs[0])
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print("FLUX city rendered", out, "render s", round(time.time() - T0, 1))
