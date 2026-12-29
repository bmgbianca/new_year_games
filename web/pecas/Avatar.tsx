import type { CSSProperties } from "react";
import { CORES, type AmuletoId, type CorId } from "../../compartilhado/catalogo";
import { IconeAmuleto } from "./IconeAmuleto";

/** O avatar de uma pessoa: o amuleto (só dela) sobre a cor do desejo (que pode repetir). */
export function Avatar(props: { amuleto: AmuletoId | null; cor: CorId | null; tamanho?: "normal" | "grande" }) {
  const cor = CORES.find((c) => c.id === props.cor);
  const classes = ["avatar"];
  if (props.tamanho === "grande") classes.push("grande");
  if (props.amuleto === null) classes.push("vazio");
  return (
    <span className={classes.join(" ")} style={{ "--c": cor?.hex ?? "#ffffff" } as CSSProperties} aria-hidden="true">
      {props.amuleto === null ? "?" : <IconeAmuleto id={props.amuleto} />}
    </span>
  );
}
