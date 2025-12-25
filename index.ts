// ---- Type definitions ----

interface Vertex {
  x: number;
  y: number;
  z: number;
}

interface TextureCoord {
  u: number;
  v: number;
  w: number;
}

interface VertexNormal {
  x: number;
  y: number;
  z: number;
}

interface LineVertex {
  vertexIndex: number;
  textureCoordsIndex: number;
}

interface FaceVertex {
  vertexIndex: number;
  textureCoordsIndex: number;
  vertexNormalIndex: number;
}

interface Face {
  material: string;
  group: string;
  smoothingGroup: number;
  vertices: FaceVertex[];
}

interface Model {
  name: string;
  vertices: Vertex[];
  textureCoords: TextureCoord[];
  vertexNormals: VertexNormal[];
  faces: Face[];
  lines: LineVertex[][];
}

interface OBJResult {
  models: Model[];
  materialLibraries: string[];
}

// ---- Class ----

class OBJFile {
  private fileContents: string;
  private defaultModelName: string;

  private result!: OBJResult;
  private currentMaterial!: string;
  private currentGroup!: string;
  private smoothingGroup!: number;

  constructor(fileContents: string, defaultModelName: string) {
    this.fileContents = fileContents;
    this.defaultModelName = defaultModelName || 'untitled';
    this._reset();
  }

  private _reset(): void {
    this.result = {
      models: [],
      materialLibraries: []
    };
    this.currentMaterial = '';
    this.currentGroup = '';
    this.smoothingGroup = 0;
  }

  parse(): OBJResult {
    this._reset();

    const _stripComments = (lineString: string): string => {
      const commentIndex = lineString.indexOf('#');
      return commentIndex > -1
        ? lineString.substring(0, commentIndex)
        : lineString;
    };

    const lines = this.fileContents.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = _stripComments(lines[i]);
      const lineItems = line.replace(/\s+/g, ' ').trim().split(' ');

      switch (lineItems[0]?.toLowerCase()) {
        case 'o':
          this._parseObject(lineItems);
          break;
        case 'g':
          this._parseGroup(lineItems);
          break;
        case 'v':
          this._parseVertexCoords(lineItems);
          break;
        case 'vt':
          this._parseTextureCoords(lineItems);
          break;
        case 'vn':
          this._parseVertexNormal(lineItems);
          break;
        case 'l':
          this._parseLine(lineItems);
          break;
        case 's':
          this._parseSmoothShadingStatement(lineItems);
          break;
        case 'f':
          this._parsePolygon(lineItems);
          break;
        case 'mtllib':
          this._parseMtlLib(lineItems);
          break;
        case 'usemtl':
          this._parseUseMtl(lineItems);
          break;
      }
    }

    return this.result;
  }

  private _createNewModel(name: string = this.defaultModelName): Model {
    return {
      name,
      vertices: [],
      textureCoords: [],
      vertexNormals: [],
      faces: [],
      lines: []
    };
  }

  private _currentModel(): Model {
    if (this.result.models.length === 0) {
      this.result.models.push(this._createNewModel());
      this.currentGroup = '';
      this.smoothingGroup = 0;
    }
    return this.result.models[this.result.models.length - 1];
  }

  private _parseObject(lineItems: string[]): void {
    const modelName =
      lineItems.length >= 2 ? lineItems[1] : this.defaultModelName;

    this.result.models.push(this._createNewModel(modelName));
    this.currentGroup = '';
    this.smoothingGroup = 0;
  }

  private _parseGroup(lineItems: string[]): void {
    if (lineItems.length !== 2) {
      throw new Error(
        'Group statements must have exactly 1 argument (eg. g group_1)'
      );
    }
    this.currentGroup = lineItems[1];
  }

  private _parseVertexCoords(lineItems: string[]): void {
    const x = lineItems[1] ? parseFloat(lineItems[1]) : 0.0;
    const y = lineItems[2] ? parseFloat(lineItems[2]) : 0.0;
    const z = lineItems[3] ? parseFloat(lineItems[3]) : 0.0;

    this._currentModel().vertices.push({ x, y, z });
  }

  private _parseTextureCoords(lineItems: string[]): void {
    const u = lineItems[1] ? parseFloat(lineItems[1]) : 0.0;
    const v = lineItems[2] ? parseFloat(lineItems[2]) : 0.0;
    const w = lineItems[3] ? parseFloat(lineItems[3]) : 0.0;

    this._currentModel().textureCoords.push({ u, v, w });
  }

  private _parseVertexNormal(lineItems: string[]): void {
    const x = lineItems[1] ? parseFloat(lineItems[1]) : 0.0;
    const y = lineItems[2] ? parseFloat(lineItems[2]) : 0.0;
    const z = lineItems[3] ? parseFloat(lineItems[3]) : 0.0;

    this._currentModel().vertexNormals.push({ x, y, z });
  }

  private _parseLine(lineItems: string[]): void {
    const totalVertices = lineItems.length - 1;
    if (totalVertices < 2) {
      throw new Error('Line statement has less than 2 vertices');
    }

    const line: LineVertex[] = [];

    for (let i = 0; i < totalVertices; i++) {
      const [v, t] = lineItems[i + 1].split('/');

      const vertexIndex = parseInt(v, 10);
      const textureCoordsIndex = t ? parseInt(t, 10) : 0;

      line.push({ vertexIndex, textureCoordsIndex });
    }

    this._currentModel().lines.push(line);
  }

  private _parsePolygon(lineItems: string[]): void {
    const totalVertices = lineItems.length - 1;
    if (totalVertices < 3) {
      throw new Error('Face statement has less than 3 vertices');
    }

    const face: Face = {
      material: this.currentMaterial,
      group: this.currentGroup,
      smoothingGroup: this.smoothingGroup,
      vertices: []
    };

    for (let i = 0; i < totalVertices; i++) {
      const parts = lineItems[i + 1].split('/');

      let vertexIndex = parseInt(parts[0], 10);
      const textureCoordsIndex = parts[1] ? parseInt(parts[1], 10) : 0;
      const vertexNormalIndex = parts[2] ? parseInt(parts[2], 10) : 0;

      if (vertexIndex === 0) {
        throw new Error('Faces use invalid vertex index of 0');
      }

      if (vertexIndex < 0) {
        vertexIndex =
          this._currentModel().vertices.length + 1 + vertexIndex;
      }

      face.vertices.push({
        vertexIndex,
        textureCoordsIndex,
        vertexNormalIndex
      });
    }

    this._currentModel().faces.push(face);
  }

  private _parseMtlLib(lineItems: string[]): void {
    if (lineItems.length >= 2) {
      this.result.materialLibraries.push(lineItems[1]);
    }
  }

  private _parseUseMtl(lineItems: string[]): void {
    if (lineItems.length >= 2) {
      this.currentMaterial = lineItems[1];
    }
  }

  private _parseSmoothShadingStatement(lineItems: string[]): void {
    if (lineItems.length !== 2) {
      throw new Error(
        'Smoothing group statements must have exactly 1 argument (eg. s <number|off>)'
      );
    }

    this.smoothingGroup =
      lineItems[1].toLowerCase() === 'off'
        ? 0
        : parseInt(lineItems[1], 10);
  }
}
