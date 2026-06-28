const AI_BASE_URL = import.meta.env.VITE_AI_BASE_URL || 'https://integrate.api.nvidia.com/v1'
const AI_API_KEY = import.meta.env.VITE_AI_API_KEY
const AI_MODEL = import.meta.env.VITE_AI_MODEL || 'nvidia/llama-3.1-nemotron-70b-instruct'

export interface AIAnalysis {
  recommendation: string
  model: string
}

class AIService {
  async analyzeHealthData(data: {
    avgHeartRate: number
    sleepHours: number
    stepsToday: number
    workoutsThisWeek: number
    workoutTypes: string[]
    customQuery?: string
  }): Promise<AIAnalysis> {
    const prompt = this.buildPrompt(data)

    if (!AI_API_KEY) {
      return {
        recommendation: 'Настройте VITE_AI_API_KEY в .env для получения ИИ-рекомендаций.',
        model: 'none',
      }
    }

    try {
      const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AI_API_KEY}`,
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Ты — фитнес-тренер и аналитик здоровья. Анализируй данные пользователя и давай персональные рекомендации на русском языке. Будь конкретным и полезным. Отвечай кратко, 3-5 предложений.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.7,
          max_tokens: 300,
        }),
      })

      const json = await res.json()
      const content = json.choices?.[0]?.message?.content ?? 'Не удалось получить рекомендацию.'

      return {
        recommendation: content,
        model: AI_MODEL,
      }
    } catch (err) {
      console.error('AI Service error:', err)
      return {
        recommendation: 'Ошибка при обращении к ИИ. Проверьте API-ключ и подключение.',
        model: AI_MODEL,
      }
    }
  }

  private buildPrompt(data: {
    avgHeartRate: number
    sleepHours: number
    stepsToday: number
    workoutsThisWeek: number
    workoutTypes: string[]
    customQuery?: string
  }): string {
    let base = `Мои данные за сегодня:
- Средний пульс: ${data.avgHeartRate} уд/мин
- Сон: ${data.sleepHours} часов
- Шаги: ${data.stepsToday}
- Тренировок за неделю: ${data.workoutsThisWeek} (${data.workoutTypes.join(', ')})`

    if (data.customQuery) {
      base += `\n- Дополнительные биомаркеры и симптомы: ${data.customQuery}`
    }

    base += `\n\nДай рекомендации по тренировкам, сну и восстановлению.`
    return base
  }
}

export const aiService = new AIService()
