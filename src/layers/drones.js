import * as Cesium from 'cesium';
import { createPointLayer } from './points.js';
import { DRONE_KINDS } from '../services/drones.js';

/**
 * The FAA's no-drone zones: each site's outline laid on the ground (they reach
 * only 400 ft above it, so a volume would be a sliver), and a marker at its
 * centre so the small sites can be found from far away. The coastal bands where
 * drones must keep away from Navy vessels get a faint wash and no marker.
 */
export function createDroneLayer(viewer) {
  const ground = viewer.scene.groundPrimitives.add(new Cesium.PrimitiveCollection());
  ground.show = false;
  const markers = createPointLayer(viewer, { name: 'drones', color: DRONE_KINDS[0].color, size: 15, alpha: 0.95, near: 1.3, far: 0.55 });
  let list = [];

  function setRestrictions(restrictions) {
    ground.removeAll();
    list = restrictions;
    const instances = [];
    for (const r of restrictions) {
      const color = Cesium.Color.fromCssColorString(DRONE_KINDS[r.kind]?.color || DRONE_KINDS[0].color).withAlpha(r.kind === 2 ? 0.12 : 0.42);
      for (const rings of r.polygons) {
        const outer = Cesium.Cartesian3.fromDegreesArray(rings[0].slice(0, -2));
        if (outer.length < 3) continue;
        instances.push(
          new Cesium.GeometryInstance({
            id: { layer: 'drones', index: r.index },
            geometry: new Cesium.PolygonGeometry({
              polygonHierarchy: new Cesium.PolygonHierarchy(
                outer,
                rings.slice(1).map((h) => new Cesium.PolygonHierarchy(Cesium.Cartesian3.fromDegreesArray(h.slice(0, -2)))),
              ),
            }),
            attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(color) },
          }),
        );
      }
    }
    if (instances.length)
      ground.add(
        new Cesium.GroundPrimitive({
          geometryInstances: instances,
          appearance: new Cesium.PerInstanceColorAppearance({ flat: true, translucent: true }),
          classificationType: Cesium.ClassificationType.TERRAIN,
          asynchronous: true,
          releaseGeometryInstances: true,
        }),
      );
    markers.setData(restrictions, {
      lat: (r) => (r.kind === 2 ? null : r.center[1]),
      lon: (r) => r.center[0],
      year: () => null,
      color: (r) => DRONE_KINDS[r.kind]?.color || DRONE_KINDS[0].color,
    });
    viewer.scene.requestRender();
  }

  return {
    setRestrictions,
    info: (index) => list[index],
    get count() {
      return list.length;
    },
    get show() {
      return ground.show;
    },
    set show(on) {
      ground.show = on;
      markers.show = on;
      viewer.scene.requestRender();
    },
  };
}
