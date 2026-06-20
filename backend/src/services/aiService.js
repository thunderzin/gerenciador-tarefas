export const suggestQuadrant = async (title, description) => {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'Você classifica tarefas pela Matriz de Eisenhower. Responda APENAS com um JSON válido no formato: {"isUrgent": boolean, "isImportant": boolean, "reasoning": "explicação breve em português, no máximo 20 palavras"}',
        },
        {
          role: 'user',
          content: `Título: ${title}\nDescrição: ${description || 'Sem descrição'}`,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Erro na API da Groq: ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices[0].message.content;
  return JSON.parse(content);
};