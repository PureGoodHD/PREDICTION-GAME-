FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY server/HandOfDoom.Api/HandOfDoom.Api.csproj server/HandOfDoom.Api/
RUN dotnet restore server/HandOfDoom.Api/HandOfDoom.Api.csproj

COPY server/HandOfDoom.Api/ server/HandOfDoom.Api/
RUN dotnet publish server/HandOfDoom.Api/HandOfDoom.Api.csproj \
    -c Release \
    -o /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
ENV ASPNETCORE_ENVIRONMENT=Production
COPY --from=build /app/publish .
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "dotnet HandOfDoom.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]
