import { Request, Response } from "express";
import fs from "fs";

export const saveEnvKeys = async (req: Request, res: Response) => {
  try {
    // pega os dados que vieram do frontend
    const configData: {
      key: string;
      value: string;
    }[] = req.body;

    let lines: string[] = [];

    // passa esses dados para a variavel lines
    configData.map((item) => {
      lines.push(`${item.key}=${item.value}`);
    });

    console.log(lines);

    fs.appendFile(".env", `${lines[0]}`, {flag: 'w'} ,(err) => {
        if (err) {
          return res.status(500).json({ error: "Erro ao salvar" });
        }
      });

    lines.slice(1).map((line) => {
      fs.appendFile(".env", `\n${line}` ,(err) => {
        if (err) {
          return res.status(500).json({ error: "Erro ao salvar" });
        }
      });
    });

    res.json({ message: "Salvo com sucesso" });

  } catch (error) {
    console.error(error);
  }
};
