defmodule EliteContinuousEvolutionEngineBackend.MixProject do
  use Mix.Project

  def project do
    [
      app: :elite_continuous_evolution_engine_backend,
      version: "1.3.0",
      elixir: "~> 1.14",
      start_permanent: Mix.env() == :prod,
      deps: []
    ]
  end

  def application do
    [
      extra_applications: [:logger],
      mod: {EliteContinuousEvolutionEngineBackend.Application, []}
    ]
  end
end
