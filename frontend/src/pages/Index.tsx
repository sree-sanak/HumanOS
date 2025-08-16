import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Users, Building2, Shield, Play, TrendingUp, Zap } from "lucide-react";
import { AuthButton } from "@/components/AuthButton";

const Index = () => {
  const features = [
    {
      icon: Users,
      title: "For Creators",
      description: "Submit human action videos and earn USDC rewards through our verification system",
      cta: "Start Earning",
      link: "/app/creators",
      gradient: "bg-gradient-primary"
    },
    {
      icon: Building2, 
      title: "For Companies",
      description: "Request custom action types and purchase video access tokens for your projects",
      cta: "Create Actions",
      link: "/app/companies",
      gradient: "bg-gradient-secondary"
    },
    {
      icon: Shield,
      title: "Protocol Admin",
      description: "Manage challenges, resolve disputes, and monitor protocol health",
      cta: "Admin Panel", 
      link: "/app/admin",
      gradient: "bg-gradient-accent"
    }
  ];

  const stats = [
    { label: "Total Videos", value: "847", icon: Play },
    { label: "Active Creators", value: "234", icon: Users },
    { label: "Companies", value: "18", icon: Building2 },
    { label: "Total Rewards", value: "$12.4K", icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <img 
              src="/logo.png" 
              alt="HumanOS Logo" 
              className="h-6 w-6 object-contain"
            />
            <span className="text-xl font-bold">HumanOS</span>
          </div>
          <AuthButton />
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 px-6 mt-16">
        <div className="container mx-auto text-center space-y-8">
          <div className="space-y-4">
            <Badge className="px-4 py-2 text-sm bg-primary/10 text-primary border-primary/20">
              <Zap className="h-4 w-4 mr-2" />
              Decentralized Human Action Marketplace
            </Badge>
            <h1 className="text-5xl md:text-7xl font-bold gradient-text leading-tight">
              HumanOS
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto">
              The first decentralized marketplace for human action videos. 
              Connect companies with creators through blockchain-verified content.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button variant="glow" size="lg" asChild>
              <Link to="/app">
                Launch App <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button variant="glass" size="lg" asChild>
              <a href="#how-it-works">
                Learn More
              </a>
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-16">
            {stats.map((stat, index) => (
              <div key={index} className="glass p-6 rounded-lg hover-lift">
                <div className="flex items-center justify-center mb-2">
                  <stat.icon className="h-6 w-6 text-primary" />
                </div>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Background Elements */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-accent/10 rounded-full blur-3xl animate-pulse" />
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6">
        <div className="container mx-auto">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl md:text-4xl font-bold">
              Choose Your Path
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Whether you're creating content, requesting actions, or managing the protocol, 
              HumanOS provides the tools you need.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card key={index} className="glass card-glow hover-lift group">
                <CardHeader className="pb-4">
                  <div className={`w-12 h-12 rounded-lg ${feature.gradient} flex items-center justify-center mb-4`}>
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="ghost" asChild className="w-full group-hover:bg-primary/10">
                    <Link to={feature.link}>
                      {feature.cta} <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 px-6 bg-muted/20">
        <div className="container mx-auto">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl md:text-4xl font-bold">
              How It Works
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              A simple three-step process that connects human creativity with digital demand
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center mx-auto text-2xl font-bold text-primary-foreground">
                1
              </div>
              <h3 className="text-xl font-semibold">Companies Request</h3>
              <p className="text-muted-foreground">
                Companies fund action types and create reward pools for specific human actions
              </p>
            </div>

            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-secondary rounded-full flex items-center justify-center mx-auto text-2xl font-bold text-secondary-foreground">
                2
              </div>
              <h3 className="text-xl font-semibold">Creators Submit</h3>
              <p className="text-muted-foreground">
                Creators stake USDC and submit videos performing the requested actions
              </p>
            </div>

            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-accent rounded-full flex items-center justify-center mx-auto text-2xl font-bold text-accent-foreground">
                3
              </div>
              <h3 className="text-xl font-semibold">Community Verifies</h3>
              <p className="text-muted-foreground">
                Challenge system ensures quality while creators earn tokens for verified content
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Index;
