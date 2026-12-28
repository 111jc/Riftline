# 战场材质

两张地图的地形、关卡、房屋、机械设备、交互、破坏结构和标识均为本项目制作。以下 [Poly Haven 的 CC0 纹理](https://polyhaven.com/license) 用于表面细节。游戏使用本地压缩副本，无需联网。

| 材质 | 作者 |
| --- | --- |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel |
| [Cliff Side](https://polyhaven.com/a/cliff_side) | Dario Barresi、James Ray Cock、Jenelle van Heerden |
| [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008) | Charlotte Baglioni、Dario Barresi |
| [Rusty Metal Sheet](https://polyhaven.com/a/rusty_metal_sheet) | Amal Kumar |
| [Sandy Gravel 02](https://polyhaven.com/a/sandy_gravel_02) | Dario Barresi |
| [Wood Planks](https://polyhaven.com/a/wood_planks) | Amal Kumar |

纹理使用 1K 漫反射、OpenGL 法线和 512 像素的环境遮蔽/粗糙度/金属度通道。开发工具 `tools/field-pack.mjs` 可重新打包这些地图资源。

## 高清附加材质

高清至超级写实档位按需载入下列 [Poly Haven CC0 扫描纹理](https://polyhaven.com/license)。高档纹理包含最高 2048 像素的漫反射与法线图，并使用压缩的遮蔽、粗糙度和金属度数据。降回流畅或均衡时释放附加纹理的显存。开发时可运行 `tools/field-pack-hd.mjs` 重新压缩。

| 材质 | 作者 |
| --- | --- |
| [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007) | Charlotte Baglioni、Dario Barresi、Rico Cilliers |
| [Road Damaged](https://polyhaven.com/a/road_damaged) | Dimitrios Savva |
| [Rocks Ground 05](https://polyhaven.com/a/rocks_ground_05) | Rob Tuytel |
| [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04) | Amal Kumar |
| [Peeling Painted Wall](https://polyhaven.com/a/peeling_painted_wall) | Dimitrios Savva |
| [Gravel Road](https://polyhaven.com/a/gravel_road) | Amal Kumar |
## 2.0 新战区

下列纹理来自 Poly Haven 的 CC0 素材库，离线压缩贴图在 src/field-zone-textures.js 中。

| 材质 | 作者 |
| --- | --- |
| [Snow 01](https://polyhaven.com/a/snow_01) | Rob Tuytel |
| [Snow 05](https://polyhaven.com/a/snow_05) | Rob Tuytel |
| [Sandstone Blocks 05](https://polyhaven.com/a/sandstone_blocks_05) | Rob Tuytel |
| [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni |
| [Sand 01](https://polyhaven.com/a/sand_01) | Rob Tuytel |
| [Metal Plate 03](https://polyhaven.com/a/metal_plate_03) | Charlotte Baglioni |
| [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor) | Dimitrios Savva |

## 三维植被

下列模型和纹理来自 [Poly Haven](https://polyhaven.com/license)，按 [CC0 1.0 公共领域贡献](https://creativecommons.org/publicdomain/zero/1.0/) 提供。离线数据收录于 `src/field-tree-data.js`。树干、枝条和蕨叶经过网格简化，阔叶树冠与积雪枝梢依据原始模型的枝叶分布重建。棕榈叶片和藤蔓在游戏中用程序生成。

| 素材 | 作者 | 游戏中的用途 |
| --- | --- | --- |
| [Island Tree 02](https://polyhaven.com/a/island_tree_02) | Rob Tuytel、Rico Cilliers | 阔叶树的树干和树皮、叶片网格与颜色、灌木叶簇 |
| [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) | Rob Tuytel、Rico Cilliers | 冷杉树干和枯枝、树皮纹理与积雪树冠轮廓 |
| [Fern 02](https://polyhaven.com/a/fern_02) | Rob Tuytel、Rico Cilliers | 林下蕨类网格与叶片纹理 |

## 岩石、军需箱与城市物件

这些 [Poly Haven 资源](https://polyhaven.com/license) 均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。保留原模型轮廓、贴图坐标与法线，减面、量化和压缩后离线嵌入 `src/field-scan-data.js`。矿区和雨林主岩石使用与画面相同的三角网格，城市小物件使用分层轮廓。箱组保留可破坏状态。美术工具为 `tests/pack-scenery.mjs`。

| 资源 | 创作者 |
| --- | --- |
| [Barrel 03](https://polyhaven.com/a/barrel_03) | Serhii Khromov |
| [Boulder 01](https://polyhaven.com/a/boulder_01) | Rico Cilliers |
| [Fire Hydrant](https://polyhaven.com/a/fire_hydrant) | Gonçalo Felício |
| [Metal Trash Can](https://polyhaven.com/a/metal_trash_can) | GurJas Studios |
| [Namaqualand Boulder 03](https://polyhaven.com/a/namaqualand_boulder_03) | Jenelle van Heerden、Dario Barresi |
| [Old Military Crate](https://polyhaven.com/a/old_military_crate) | Jack Mavar |
| [Plastic Crate 01](https://polyhaven.com/a/plastic_crate_01) | PierreB3D |
| [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) | Kless Gyzen |
| [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) | Kless Gyzen |
| [Trashbag](https://polyhaven.com/a/trashbag) | Benny Weimer |
| [Wooden Military Crate](https://polyhaven.com/a/wooden_military_crate) | Prabhjinder Singh |
