import {
  Color3,
  Material,
  MaterialPluginBase,
  ShaderLanguage,
  UniformBuffer,
  Vector3
} from "@babylonjs/core";

/**
 * Fresnel rim + silhouette-preserving hit flash for character PBR materials.
 *
 * Adds `rimColor * pow(1 - N.V, rimPower) * rimIntensity` on top of the lit colour,
 * plus a flash term that is mostly concentrated on the rim (keeps interior detail
 * readable) with a small uniform body tint. An optional painted "key light" (soft wrap
 * + tight Blinn gloss from a fixed world direction) sculpts dark chitin so it never
 * reads as a flat cut-out, independent of the scene's direct lights. Zero extra draw
 * calls: every value is a uniform, so dressing systems can drive it per frame without
 * recompiling shaders.
 *
 * Runs after SilkMaterialPlugin (priority 200) so the abdomen gradient mask never
 * swallows the rim.
 */
export class CharacterRimMaterialPlugin extends MaterialPluginBase {
  public readonly rimColor = new Color3(0.6, 0.85, 1.0);
  public rimIntensity = 1.0;
  public rimPower = 2.5;
  public readonly flashColor = new Color3(1.0, 1.0, 1.0);
  /** 0..1 flash envelope, driven by the dressing system. */
  public flashAmount = 0.0;
  /** Uniform body tint at full flash (rim receives several times this). */
  public flashBodyTint = 0.2;
  /** Rim multiplier while flashing. */
  public flashRimBoost = 2.4;
  /** Painted key light (0 intensity = off). Direction points from the surface toward the light. */
  public readonly keyColor = new Color3(0.8, 0.84, 1.0);
  public readonly keyDirection = new Vector3(-0.45, 0.75, -0.5).normalize();
  public keyIntensity = 0.0;
  public keyGlossPower = 28.0;
  /** Share of the key that is soft wrap (form shading) vs. tight gloss. */
  public keyWrap = 0.18;

  constructor(
    material: Material,
    options?: {
      rimColor?: Color3;
      rimIntensity?: number;
      rimPower?: number;
      flashBodyTint?: number;
      flashRimBoost?: number;
      keyColor?: Color3;
      keyIntensity?: number;
      keyGlossPower?: number;
      keyWrap?: number;
    }
  ) {
    super(material, "CharacterRim", 300, { CHAR_RIM: false });

    if (options?.rimColor) this.rimColor.copyFrom(options.rimColor);
    if (options?.rimIntensity !== undefined) this.rimIntensity = options.rimIntensity;
    if (options?.rimPower !== undefined) this.rimPower = options.rimPower;
    if (options?.flashBodyTint !== undefined) this.flashBodyTint = options.flashBodyTint;
    if (options?.flashRimBoost !== undefined) this.flashRimBoost = options.flashRimBoost;
    if (options?.keyColor) this.keyColor.copyFrom(options.keyColor);
    if (options?.keyIntensity !== undefined) this.keyIntensity = options.keyIntensity;
    if (options?.keyGlossPower !== undefined) this.keyGlossPower = options.keyGlossPower;
    if (options?.keyWrap !== undefined) this.keyWrap = options.keyWrap;

    this._enable(true);
  }

  public prepareDefines(defines: Record<string, boolean>): void {
    defines["CHAR_RIM"] = true;
  }

  public getClassName(): string {
    return "CharacterRimMaterialPlugin";
  }

  public getUniforms() {
    return {
      ubo: [
        { name: "u_charRimColor", size: 3, type: "vec3" },
        { name: "u_charFlashColor", size: 3, type: "vec3" },
        { name: "u_charRimParams", size: 4, type: "vec4" },
        { name: "u_charFlashParams", size: 2, type: "vec2" },
        { name: "u_charKeyColor", size: 3, type: "vec3" },
        { name: "u_charKeyDir", size: 3, type: "vec3" },
        { name: "u_charKeyParams", size: 3, type: "vec3" }
      ],
      fragment: `
        #ifdef CHAR_RIM
        uniform vec3 u_charRimColor;
        uniform vec3 u_charFlashColor;
        uniform vec4 u_charRimParams;
        uniform vec2 u_charFlashParams;
        uniform vec3 u_charKeyColor;
        uniform vec3 u_charKeyDir;
        uniform vec3 u_charKeyParams;
        #endif
      `
    };
  }

  public isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL;
  }

  public bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateColor3("u_charRimColor", this.rimColor);
    uniformBuffer.updateColor3("u_charFlashColor", this.flashColor);
    uniformBuffer.updateFloat4(
      "u_charRimParams",
      this.rimIntensity,
      this.rimPower,
      this.flashAmount,
      this.flashBodyTint
    );
    uniformBuffer.updateFloat2("u_charFlashParams", this.flashRimBoost, 0.0);
    uniformBuffer.updateColor3("u_charKeyColor", this.keyColor);
    uniformBuffer.updateVector3("u_charKeyDir", this.keyDirection);
    uniformBuffer.updateFloat3("u_charKeyParams", this.keyIntensity, this.keyGlossPower, this.keyWrap);
  }

  public getCustomCode(
    shaderType: string,
    shaderLanguage?: ShaderLanguage
  ): Record<string, string> | null {
    if (shaderLanguage !== undefined && shaderLanguage !== ShaderLanguage.GLSL) return null;
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
        #ifdef CHAR_RIM
        // Unperturbed normal: bump-mapped normals would smear the rim across the whole
        // surface (grey, washed-out chitin) instead of a crisp silhouette edge.
        vec3 charN = geometricNormalW;
        float charNdV = clamp(dot(charN, viewDirectionW), 0.0, 1.0);
        float charRim = pow(1.0 - charNdV, max(u_charRimParams.y, 0.5));
        vec3 charRimAdd = u_charRimColor * (charRim * u_charRimParams.x);
        float charFlash = u_charRimParams.z;
        charRimAdd += u_charFlashColor * (charFlash * (u_charRimParams.w + charRim * u_charFlashParams.x));
        if (u_charKeyParams.x > 0.0) {
          vec3 charL = normalize(u_charKeyDir);
          float charWrap = clamp((dot(charN, charL) + 0.35) / 1.35, 0.0, 1.0);
          vec3 charH = normalize(charL + viewDirectionW);
          float charGloss = pow(clamp(dot(charN, charH), 0.0, 1.0), max(u_charKeyParams.y, 1.0));
          charRimAdd += u_charKeyColor * (u_charKeyParams.x * (charWrap * charWrap * u_charKeyParams.z + charGloss));
        }
        finalColor.rgb += charRimAdd;
        #endif
      `
    };
  }
}
