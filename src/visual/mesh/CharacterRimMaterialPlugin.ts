import {
  Color3,
  Material,
  MaterialPluginBase,
  ShaderLanguage,
  UniformBuffer
} from "@babylonjs/core";

/**
 * Fresnel rim + silhouette-preserving hit flash for character PBR materials.
 *
 * Adds `rimColor * pow(1 - N.V, rimPower) * rimIntensity` on top of the lit colour,
 * plus a flash term that is mostly concentrated on the rim (keeps interior detail
 * readable) with a small uniform body tint. Zero extra draw calls: every value is a
 * uniform, so dressing systems can drive it per frame without recompiling shaders.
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

  constructor(
    material: Material,
    options?: {
      rimColor?: Color3;
      rimIntensity?: number;
      rimPower?: number;
      flashBodyTint?: number;
      flashRimBoost?: number;
    }
  ) {
    super(material, "CharacterRim", 300, { CHAR_RIM: false });

    if (options?.rimColor) this.rimColor.copyFrom(options.rimColor);
    if (options?.rimIntensity !== undefined) this.rimIntensity = options.rimIntensity;
    if (options?.rimPower !== undefined) this.rimPower = options.rimPower;
    if (options?.flashBodyTint !== undefined) this.flashBodyTint = options.flashBodyTint;
    if (options?.flashRimBoost !== undefined) this.flashRimBoost = options.flashRimBoost;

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
        { name: "u_charFlashParams", size: 2, type: "vec2" }
      ],
      fragment: `
        #ifdef CHAR_RIM
        uniform vec3 u_charRimColor;
        uniform vec3 u_charFlashColor;
        uniform vec4 u_charRimParams;
        uniform vec2 u_charFlashParams;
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
        float charNdV = clamp(dot(normalW, viewDirectionW), 0.0, 1.0);
        float charRim = pow(1.0 - charNdV, max(u_charRimParams.y, 0.5));
        vec3 charRimAdd = u_charRimColor * (charRim * u_charRimParams.x);
        float charFlash = u_charRimParams.z;
        charRimAdd += u_charFlashColor * (charFlash * (u_charRimParams.w + charRim * u_charFlashParams.x));
        finalColor.rgb += charRimAdd;
        #endif
      `
    };
  }
}
